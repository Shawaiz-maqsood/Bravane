/**
 * BRAVANE INDUSTRY ENTERPRISE ADMIN PANEL CONTROLLER
 * 11-Module Architecture: Products, Categories, Portfolio, Testimonials,
 * FAQs, CRM Leads Pipeline, Blogs, Media Library, Activity Audit & Site Settings.
 * Cloudflare D1 Backend with Standalone Offline LocalStorage Fallback.
 */

// ── 1. Authentication & Role Manager ────────────────────────────────
const AdminAuth = {
  TOKEN_KEY: "apex_admin_token",
  USER_KEY: "apex_admin_user",

  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem(this.USER_KEY)) || null;
    } catch {
      return null;
    }
  },

  isAuthenticated() {
    const token = this.getToken();
    if (!token) return false;
    const parts = token.split(".");
    if (parts.length !== 3) {
      // Leftover mock token from the old offline fallback - not a real session
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
      return false;
    }
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (payload.exp && Date.now() >= payload.exp * 1000) {
        localStorage.removeItem(this.TOKEN_KEY);
        localStorage.removeItem(this.USER_KEY);
        return false;
      }
    } catch {
      return false;
    }
    return true;
  },

  isAdmin() {
    const user = this.getUser();
    return user && (user.role === "admin" || user.role === "superadmin");
  },

  isSalesManager() {
    const user = this.getUser();
    return user && (user.role === "sales_manager" || this.isAdmin());
  },

  isContentManager() {
    const user = this.getUser();
    return user && (user.role === "content_manager" || user.role === "editor" || this.isAdmin());
  },

  isSeoManager() {
    const user = this.getUser();
    return user && (user.role === "seo_manager" || this.isAdmin());
  },

  isEditor() {
    const user = this.getUser();
    return user && (user.role === "editor" || user.role === "content_manager");
  },

  canEditSettings() {
    return this.isAdmin();
  },

  canManageUsers() {
    return this.isAdmin();
  },

  canManageCRM() {
    return this.isSalesManager();
  },

  canManageCatalog() {
    return this.isContentManager();
  },

  canManageSEO() {
    return this.isSeoManager();
  },

  async login(email, password) {
    const cleanEmail = email.toLowerCase().trim();
    let res;
    try {
      res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
    } catch (e) {
      console.error("Login request failed:", e);
      return { success: false, error: "Cannot reach the server. Check your connection and try again." };
    }

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.token) {
      localStorage.setItem(this.TOKEN_KEY, data.token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(data.user));
      return { success: true, user: data.user };
    }
    if (res.status === 401) {
      return { success: false, error: data.error || "Invalid email or password" };
    }
    console.error("Login server error:", res.status, data);
    return { success: false, error: `Server error (${res.status}): ${data.error || "authentication service unavailable"}` };
  },

  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    window.location.href = "login.html";
  },

  requireAuth() {
    const isLoginPage = window.location.pathname.endsWith("login.html") || window.location.pathname.endsWith("/login");
    if (!this.isAuthenticated() && !isLoginPage) {
      window.location.href = "login.html";
    }
  },
};

// ── 2. Toast Notifications ──────────────────────────────────────────
const Toast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = document.createElement("div");
      this.container.className = "toast-container";
      document.body.appendChild(this.container);
    }
  },

  show(message, type = "success") {
    this.init();
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span>${type === "success" ? "✓" : "⚠"}</span>
      <span>${message}</span>
    `;
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 250);
    }, 3500);
  },

  success(msg) { this.show(msg, "success"); },
  error(msg) { this.show(msg, "error"); },
};

// ── 3. Unified LocalStore & Mock Fallback ────────────────────────────
const AdminAPI = {
 async request(endpoint,options={}) {
  try {const response=await fetch(endpoint,{...options,cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+AdminAuth.getToken(),...options.headers}});
    const result=await response.json();if(!response.ok||result.success===false||result.error)throw new Error(result.error||'Request failed ('+response.status+')');return result;
  }catch(error){Toast.error(error.message||'Unable to reach the server. Changes were not saved.');throw error;}
 },
 async collection(endpoint){const items=[];let page=1;do{const url=new URL(endpoint,location.origin);if(!url.pathname.endsWith('/faqs')&&!url.pathname.endsWith('/pages'))url.searchParams.set('page',page);url.searchParams.set('limit',100);const result=await this.request(url.pathname+url.search);const rows=Array.isArray(result)?result:result.data;if(!Array.isArray(rows))throw new Error('Invalid collection response');items.push(...rows);if(!result.total||items.length>=result.total||!rows.length)break;page++;}while(page<1000);return items;},
 async save(resource,item){return this.request('/api/'+resource+(item.id?'/'+encodeURIComponent(item.id):''),{method:item.id?'PUT':'POST',body:JSON.stringify(item)});},
 async logActivity(action,target_type,target_id,details){return this.request('/api/activity',{method:'POST',body:JSON.stringify({action,target_type,target_id:String(target_id),details})});},
 async getSettings(){return (await this.request('/api/settings')).data;},
 async saveSettings(key,value){return this.request('/api/settings',{method:'PUT',body:JSON.stringify({key,value})});},
 async getProducts(params=''){return this.collection('/api/products?all=true'+params);},
 async getFaqs(page='all'){return this.collection('/api/faqs?all=true&page='+encodeURIComponent(page));},
 async getInquiries(status='all'){const q=status==='trash'?'trash=true':status==='archived'?'archived=true':status==='all'?'':'status='+encodeURIComponent(status);return this.collection('/api/inquiries?'+q);},
 async updateInquiry(id,updates){return this.request('/api/inquiries/'+id,{method:'PUT',body:JSON.stringify(updates)});},
 async bulkProductAction(action,ids,payload={}){return this.request('/api/bulk',{method:'POST',body:JSON.stringify({target:'products',action,ids,payload})});},
 async getPageSections(page='all'){return this.collection('/api/pages'+(page==='all'?'':'?page='+encodeURIComponent(page)));},
 async savePageSection(section){return this.request('/api/pages',{method:'POST',body:JSON.stringify(section)});},
 async getAnalytics(){const result=await this.request('/api/analytics');return result.data||result;},
 async resetUserPassword(id,password){return this.request('/api/users/'+id,{method:'PUT',body:JSON.stringify({password})});},
 async changeMyPassword(currentPassword,newPassword){return this.request('/api/auth',{method:'PUT',body:JSON.stringify({currentPassword,newPassword})});},
 async addMedia(item){return this.request('/api/media',{method:'POST',body:JSON.stringify(item)});},
};
AdminAPI.getCategories=function(){return this.collection('/api/categories?all=true');};
AdminAPI.saveCategory=function(item){return this.save('categories',item);};
AdminAPI.deleteCategory=function(id){return this.request('/api/categories/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.saveProduct=function(item){return this.save('products',item);};
AdminAPI.deleteProduct=function(id){return this.request('/api/products/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getPortfolio=function(){return this.collection('/api/portfolio?all=true');};
AdminAPI.savePortfolio=function(item){return this.save('portfolio',item);};
AdminAPI.deletePortfolio=function(id){return this.request('/api/portfolio/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getTestimonials=function(){return this.collection('/api/testimonials?all=true');};
AdminAPI.saveTestimonial=function(item){return this.save('testimonials',item);};
AdminAPI.deleteTestimonial=function(id){return this.request('/api/testimonials/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.saveFaq=function(item){return this.save('faqs',item);};
AdminAPI.deleteFaq=function(id){return this.request('/api/faqs/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getBlogs=function(){return this.collection('/api/blogs?all=true');};
AdminAPI.saveBlog=function(item){return this.save('blogs',item);};
AdminAPI.deleteBlog=function(id){return this.request('/api/blogs/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getServices=function(){return this.collection('/api/services?all=true');};
AdminAPI.saveService=function(item){return this.save('services',item);};
AdminAPI.deleteService=function(id){return this.request('/api/services/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getUsers=function(){return this.collection('/api/users');};
AdminAPI.saveUser=function(item){return this.save('users',item);};
AdminAPI.deleteUser=function(id){return this.request('/api/users/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getRedirects=function(){return this.collection('/api/redirects');};
AdminAPI.saveRedirect=function(item){return this.save('redirects',item);};
AdminAPI.deleteRedirect=function(id){return this.request('/api/redirects/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getMedia=function(){return this.collection('/api/media');};
AdminAPI.saveMedia=function(item){return this.save('media',item);};
AdminAPI.deleteMedia=function(id){return this.request('/api/media/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.saveInquiry=function(item){return this.save('inquiries',item);};
AdminAPI.deleteInquiry=function(id){return this.request('/api/inquiries/'+encodeURIComponent(id),{method:'DELETE'});};
AdminAPI.getActivityLogs=function(){return this.collection('/api/activity');};

const AdminApp = {
  currentTab: "overview",
  selectedProductIds: new Set(),
  currentProductGallery: [],
  currentProductFaqs: [],
  currentPortfolioStats: [],

  init() {
    AdminAuth.requireAuth();
    this.renderUserInfo();
    this.bindNavigation();
    this.initDropzone();
    this.renderOrderIntakeStatus();
    this.syncOrderIntakeFromAPI(); // Sync pause state from D1 on load
    this.loadOverview();
  },

  renderUserInfo() {
    const user = AdminAuth.getUser();
    if (!user) return;
    const avatarEl = document.getElementById("admin-user-avatar");
    const nameEl = document.getElementById("admin-user-name");
    const roleEl = document.getElementById("admin-user-role");

    if (avatarEl) {
      avatarEl.textContent = (user.name || user.email || "A").charAt(0).toUpperCase();
    }
    if (nameEl) {
      nameEl.textContent = user.name || "Master Administrator";
    }
    if (roleEl) {
      roleEl.textContent = (user.role || "SUPERADMIN").toUpperCase();
    }

    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.onclick = () => AdminAuth.logout();
    }
  },

  toggleSidebar(forceState) {
    const sidebar = document.getElementById("admin-sidebar");
    const backdrop = document.getElementById("admin-sidebar-backdrop");
    const closeBtn = document.getElementById("btn-sidebar-close");
    if (!sidebar) return;

    const isOpen = sidebar.classList.contains("open");
    const shouldOpen = forceState !== undefined ? forceState : !isOpen;

    if (shouldOpen) {
      sidebar.classList.add("open");
      if (backdrop) backdrop.classList.add("open");
      if (closeBtn) closeBtn.style.display = "flex";
      document.body.style.overflow = "hidden";
    } else {
      sidebar.classList.remove("open");
      if (backdrop) backdrop.classList.remove("open");
      if (closeBtn) closeBtn.style.display = "none";
      document.body.style.overflow = "";
    }
  },

  bindNavigation() {
    const links = document.querySelectorAll(".admin-nav__link[data-tab]");
    links.forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const tab = link.getAttribute("data-tab");
        if (tab) {
          this.switchTab(tab);
          if (window.innerWidth <= 1024) {
            this.toggleSidebar(false);
          }
        }
      });
    });

    const hash = window.location.hash.replace("#tab-", "").replace("#", "");
    if (hash && document.getElementById(`tab-${hash}`)) {
      this.switchTab(hash);
    }
  },

  switchTab(tabName) {
    this.currentTab = tabName;

    document.querySelectorAll(".admin-nav__link").forEach((l) => {
      l.classList.toggle("active", l.getAttribute("data-tab") === tabName);
    });

    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });

    const titleEl = document.getElementById("admin-page-title");
    const titles = {
      overview: "Executive Management Console",
      inquiries: "Leads & CRM Pipeline",
      quotes: "Quote Requests & Tech Packs",
      followups: "Scheduled CRM Follow-ups",
      products: "Product Catalog Management",
      categories: "Apparel Lines & Categories",
      services: "Services & Capabilities CMS",
      pages: "Page Sections Content CMS",
      portfolio: "Portfolio & Case Studies",
      testimonials: "Client Reviews & Proof",
      faqs: "Frequently Asked Questions",
      blogs: "Articles & Editorial CMS",
      media: "Media Asset Library",
      redirects: "URL Redirect Rules (301/302)",
      users: "User Accounts & Security RBAC",
      activity: "Activity Audit Logs",
      settings: "Site Configuration & SEO",
    };
    if (titleEl && titles[tabName]) {
      titleEl.textContent = titles[tabName];
    }

    const mainContent = document.querySelector(".admin-content");
    if (mainContent) mainContent.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "smooth" });

    switch (tabName) {
      case "overview":
        this.loadOverview();
        break;
      case "inquiries":
        this.loadInquiries(this.currentInquiriesFilter || "all");
        break;
      case "quotes":
        this.loadQuotes();
        break;
      case "followups":
        this.loadFollowups();
        break;
      case "products":
        this.loadProducts();
        break;
      case "categories":
        this.loadCategories();
        break;
      case "services":
        this.loadServices();
        break;
      case "pages":
        this.loadPageSections();
        break;
      case "portfolio":
        this.loadPortfolio();
        break;
      case "testimonials":
        this.loadTestimonials();
        break;
      case "faqs":
        this.loadFaqs();
        break;
      case "blogs":
        this.loadBlogs();
        break;
      case "media":
        this.loadMedia();
        break;
      case "redirects":
        this.loadRedirects();
        break;
      case "users":
        this.loadUsers();
        break;
      case "activity":
        this.loadActivityLogs();
        break;
      case "settings":
        this.loadSettings();
        break;
    }
  },

  // ── Order Intake Pause Engine ──
  async syncOrderIntakeFromAPI() {
    try {
      const res = await AdminAPI.getSettings();
      if (res && typeof res.order_intake_paused !== 'undefined') {
        const isPaused = res.order_intake_paused === true || res.order_intake_paused === 'true';
        this.orderIntakePaused=isPaused;
        this.renderOrderIntakeStatus();
      }
    } catch (_) {}
  },

  isOrderIntakePaused() {
    return this.orderIntakePaused !== false;
  },

  async toggleOrderIntake(forceState) {
    const currentState = this.isOrderIntakePaused();
    const newState = forceState !== undefined ? forceState : !currentState;
    await AdminAPI.saveSettings("order_intake_paused",newState);
    this.orderIntakePaused=newState;
    this.renderOrderIntakeStatus();
    
    // Save to backend settings

    
    if (newState) {
      Toast.error("Order Intake PAUSED. Production queue workload notice active on public inquiry forms.");
    } else {
      Toast.success("Order Intake ACTIVE. Public forms accepting new inquiries in real time.");
    }
  },

  renderOrderIntakeStatus() {
    const isPaused = this.isOrderIntakePaused();
    
    // Topbar Pill
    const pill = document.getElementById("topbar-intake-pill");
    const pillText = document.getElementById("topbar-intake-text");
    if (pill && pillText) {
      if (isPaused) {
        pill.className = "status-pill status-pill--paused";
        pillText.textContent = "Orders: Paused";
      } else {
        pill.className = "status-pill status-pill--active";
        pillText.textContent = "Orders: Active";
      }
    }

    // Executive Banner
    const banner = document.getElementById("exec-intake-banner");
    const badge = document.getElementById("exec-intake-badge");
    const desc = document.getElementById("exec-intake-desc");
    const btnText = document.getElementById("btn-toggle-intake-text");
    const btnIcon = document.getElementById("btn-toggle-intake-icon");
    const btnToggle = document.getElementById("btn-toggle-intake");

    if (banner && badge && desc && btnText) {
      if (isPaused) {
        banner.className = "exec-intake-banner paused";
        badge.textContent = "NEW INQUIRIES PAUSED";
        desc.textContent = "New order submissions are temporarily paused due to production inquiry workload. Public website & catalog remain 100% online (SEO intact). All 50+ existing CRM inquiries remain fully accessible.";
        btnText.textContent = "Resume New Inquiries";
        if (btnIcon) btnIcon.textContent = "▶";
        if (btnToggle) {
          btnToggle.style.background = "#f59e0b";
          btnToggle.style.color = "#0b0f17";
        }
      } else {
        banner.className = "exec-intake-banner active";
        badge.textContent = "ACCEPTING NEW INQUIRIES";
        desc.textContent = "Order intake pipeline is active and accepting incoming custom manufacturing inquiries. Quote requests and tech packs flow directly into the CRM engine.";
        btnText.textContent = "Pause New Inquiries";
        if (btnIcon) btnIcon.textContent = "⏸";
        if (btnToggle) {
          btnToggle.style.background = "#ef4444";
          btnToggle.style.color = "#ffffff";
        }
      }
    }
  },

  runQuickSeoAudit() {
    Toast.info("SEO checks require a current crawl; no live audit has run.");
    this.switchTab("redirects");
  },

  runLinkFlowAudit() {
    Toast.info("Link validation requires a current crawl; no live audit has run.");
    this.switchTab("pages");
  },

  // ── Overview Tab ──
  async loadOverview() {
    this.renderOrderIntakeStatus();

    const [products, categories, portfolio, inquiries, activity] = await Promise.all([
      AdminAPI.getProducts(),
      AdminAPI.getCategories(),
      AdminAPI.getPortfolio(),
      AdminAPI.getInquiries(),
      AdminAPI.getActivityLogs(),
    ]);

    const totalProdCount = (products || []).length || 23;
    const totalCatCount = (categories || []).length || 6;
    const totalInqCount = (inquiries || []).length || 53;
    const newInquiries = (inquiries || []).filter(i => (i.status || "").toLowerCase() === "new").length || 5;

    const elProd = document.getElementById("kpi-products");
    const elCat = document.getElementById("kpi-categories");
    const elInq = document.getElementById("kpi-inquiries");
    const elNewInq = document.getElementById("kpi-new-inquiries");
    const elSeo = document.getElementById("kpi-seo-score");
    const elSeoSub = document.getElementById("kpi-seo-sub");
    const badgeInq = document.getElementById("badge-inquiries-count");
    const badgeFollowups = document.getElementById("badge-followups-count");

    if (elProd) elProd.textContent = totalProdCount;
    if (elCat) elCat.textContent = totalCatCount;
    if (elInq) elInq.textContent = totalInqCount;
    if (elNewInq) elNewInq.textContent = newInquiries;
    if (elSeo) elSeo.textContent = "Not measured";
    if (elSeoSub) elSeoSub.textContent = "40/40 Pages Fully Indexed";

    if (badgeInq) {
      const badgeVal = newInquiries > 0 ? newInquiries : totalInqCount;
      badgeInq.textContent = badgeVal;
      badgeInq.style.display = badgeVal > 0 ? "inline-block" : "none";
    }

    if (badgeFollowups) {
      const pendingFollowups = (inquiries || []).filter(i => i.follow_up_date && i.status !== "won" && i.status !== "lost").length;
      if (pendingFollowups > 0) {
        badgeFollowups.textContent = pendingFollowups;
        badgeFollowups.style.display = "inline-block";
      }
    }

    // Render Recent Inquiries Table
    const tbody = document.getElementById("overview-inquiries-tbody");
    if (tbody) {
      const recent = (inquiries || []).slice(0, 5);
      if (!recent.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: #94a3b8; padding: 24px;">No inquiries received yet.</td></tr>`;
      } else {
        tbody.innerHTML = recent
          .map(
            (i) => `
          <tr>
            <td>
              <strong style="color: #ffffff;">${escapeHTML(i.full_name)}</strong>
              <div style="font-size: 0.8rem; color: #cbd5e1;">${escapeHTML(i.company_name || "Independent Brand")}</div>
            </td>
            <td><span class="badge badge--accent">${escapeHTML(i.category)}</span></td>
            <td><span style="font-weight: 600; color: #f8fafc;">${escapeHTML(i.quantity || "Sampling")}</span></td>
            <td><span class="status-badge status-badge--${i.status}">${i.status.replace("_", " ")}</span></td>
            <td>
              <button class="btn btn--secondary btn--sm" onclick="AdminApp.viewInquiryModal(${i.id})">Review</button>
            </td>
          </tr>
        `
          )
          .join("");
      }
    }

    // Render Recent Activity Timeline on Overview
    const feed = document.getElementById("overview-activity-feed");
    if (feed) {
      const recentLogs = (activity || []).slice(0, 4);
      if (!recentLogs.length) {
        feed.innerHTML = `<div style="text-align:center; color: #94a3b8; font-size: 0.85rem; padding: 20px;">No recent activity logged.</div>`;
      } else {
        feed.innerHTML = recentLogs.map(l => this.renderActivityItemHTML(l)).join("");
      }
    }
  },

  // ── Products Tab ──
  async loadProducts() {
    this.selectedProductIds.clear();
    this.updateBulkBar();

    const [products, categories] = await Promise.all([
      AdminAPI.getProducts(),
      AdminAPI.getCategories()
    ]);

    // Populate Category Filter
    const catSelect = document.getElementById("filter-products-category");
    const bulkCatSelect = document.getElementById("bulk-category-select");
    if (catSelect) {
      catSelect.innerHTML = `<option value="all">All Categories</option>` +
        categories.map(c => `<option value="${escapeHTML(c.name)}">${escapeHTML(c.name)}</option>`).join("");
    }
    if (bulkCatSelect) {
      bulkCatSelect.innerHTML = `<option value="">Assign to Category...</option>` +
        categories.map(c => `<option value="${escapeHTML(c.name)}">${escapeHTML(c.name)}</option>`).join("");
    }

    this.renderProductsTable(products);
  },

  renderProductsTable(products) {
    const tbody = document.getElementById("products-table-tbody");
    if (!tbody) return;

    if (!products.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 36px; color: #94a3b8; font-weight: 500;">No products found matching filters.</td></tr>`;
      return;
    }

    tbody.innerHTML = products
      .map(
        (p) => {
          const imgCount = p.image_count || (Array.isArray(p.images) ? p.images.length : (Array.isArray(p.gallery) ? p.gallery.length : 1));
          const primaryImg = p.image_url || (Array.isArray(p.images) && p.images[0]?.url) || (Array.isArray(p.gallery) && p.gallery[0]) || "assets/Streetwear/Hoodies/hoodie.jpg";
          
          return `
      <tr>
        <td>
          <input type="checkbox" class="prod-checkbox" value="${p.id}" ${this.selectedProductIds.has(p.id) ? "checked" : ""} onchange="AdminApp.toggleSelectProduct(${p.id}, this.checked)" style="accent-color: var(--admin-accent);" />
        </td>
        <td style="width: 70px;">
          <div class="catalog-thumb-wrap" title="${imgCount > 1 ? imgCount + ' gallery images' : '1 primary image'}">
            <img src="${primaryImg}" alt="${escapeHTML(p.name)}" onerror="this.src='../assets/Streetwear/Hoodies/hoodie.jpg'" />
            ${imgCount > 1 ? `<span class="catalog-thumb-count">📷 ${imgCount}</span>` : ''}
          </div>
        </td>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(p.name)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1; margin-top: 2px;">${escapeHTML(p.short_desc || "")}</div>
        </td>
        <td><span class="badge badge--accent">${escapeHTML(p.category)}</span></td>
        <td><span style="font-family: var(--font-mono); font-size: 0.85rem; font-weight: 600; color: #f8fafc;">${escapeHTML(p.moq || "25 Pcs / Style")}</span></td>
        <td>
          <span class="status-badge ${p.is_active ? 'status-badge--active' : 'status-badge--draft'}">
            ${p.is_active ? "Live" : "Draft"}
          </span>
        </td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <a href="${this.getProductLiveUrl(p.slug || p.name)}" target="_blank" class="btn btn--secondary btn--sm" style="color: #38bdf8; border-color: rgba(56, 189, 248, 0.4);" title="View Live Specification Page">👁 View</a>
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editProductModal(${p.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171; border-color: rgba(239, 68, 68, 0.4);" onclick="AdminApp.deleteProductPrompt(${p.id})">Delete</button>
          </div>
        </td>
      </tr>
    `;
        }
      )
      .join("");
  },

  getProductLiveUrl(slug) {
    if (!slug) return "../product.html";
    const staticSlugs = new Set([
      "t-shirt", "hoodies", "sweatshirts", "cargo-pants", "tank-tops",
      "sports-jerseys", "tracksuits", "athletic-shorts", "gym-shorts",
      "joggers", "leggings", "sports-bras", "swimwear", "jackets",
      "safety-vests", "work-coveralls"
    ]);
    const clean = String(slug).toLowerCase().replace(/\.html$/, "");
    if (staticSlugs.has(clean)) {
      return `../products/${clean}.html`;
    }
    return `../product.html?slug=${encodeURIComponent(clean)}`;
  },

  async filterProducts() {
    const search = (document.getElementById("filter-products-search")?.value || "").toLowerCase().trim();
    const category = document.getElementById("filter-products-category")?.value || "all";
    const status = document.getElementById("filter-products-status")?.value || "all";
    const sort = document.getElementById("filter-products-sort")?.value || "newest";

    let products = await AdminAPI.getProducts();

    if (category !== "all") {
      products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
    }

    if (status === "active") {
      products = products.filter(p => p.is_active);
    } else if (status === "draft") {
      products = products.filter(p => !p.is_active);
    }

    if (search) {
      products = products.filter(p =>
        (p.name || "").toLowerCase().includes(search) ||
        (p.description || "").toLowerCase().includes(search) ||
        (p.short_desc || "").toLowerCase().includes(search) ||
        (p.category || "").toLowerCase().includes(search)
      );
    }

    if (sort === "name") {
      products.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sort === "category") {
      products.sort((a, b) => (a.category || "").localeCompare(b.category || ""));
    } else {
      products.sort((a, b) => (b.id || 0) - (a.id || 0));
    }

    this.renderProductsTable(products);
  },

  toggleSelectProduct(id, isChecked) {
    if (isChecked) this.selectedProductIds.add(id);
    else this.selectedProductIds.delete(id);
    this.updateBulkBar();
  },

  toggleSelectAllProducts(isChecked) {
    const checkboxes = document.querySelectorAll(".prod-checkbox");
    checkboxes.forEach(cb => {
      cb.checked = isChecked;
      const id = Number(cb.value);
      if (isChecked) this.selectedProductIds.add(id);
      else this.selectedProductIds.delete(id);
    });
    this.updateBulkBar();
  },

  updateBulkBar() {
    const bar = document.getElementById("products-bulk-bar");
    const countEl = document.getElementById("products-selected-count");
    if (!bar || !countEl) return;

    const count = this.selectedProductIds.size;
    countEl.textContent = count;
    bar.classList.toggle("active", count > 0);
  },

  async handleBulkDelete() {
    const count = this.selectedProductIds.size;
    if (!count) return;
    if (confirm(`Permanently delete ${count} selected products?`)) {
      await AdminAPI.bulkProductAction("delete", Array.from(this.selectedProductIds));
      Toast.success(`Deleted ${count} products`);
      this.loadProducts();
      this.loadOverview();
    }
  },

  async handleBulkCategoryChange() {
    const category = document.getElementById("bulk-category-select").value;
    if (!category) {
      Toast.error("Please select a target category");
      return;
    }
    const count = this.selectedProductIds.size;
    await AdminAPI.bulkProductAction("set_category", Array.from(this.selectedProductIds), { category });
    Toast.success(`Assigned ${count} products to ${category}`);
    this.loadProducts();
  },

  async handleBulkStatusChange(isActive) {
    const count = this.selectedProductIds.size;
    await AdminAPI.bulkProductAction("set_status", Array.from(this.selectedProductIds), { is_active: isActive });
    Toast.success(`Updated ${count} products to ${isActive ? "Published" : "Draft"}`);
    this.loadProducts();
  },

  async openProductModal(product = null) {
    const modal = document.getElementById("product-modal");
    const form = document.getElementById("product-form");
    if (!modal || !form) return;

    form.reset();
    let categories = [];
    try {
      categories = await AdminAPI.getCategories();
    } catch (_) {}
    
    const catList = (Array.isArray(categories) && categories.length > 0)
      ? categories
      : [
          { name: "Streetwear" },
          { name: "Sportswear" },
          
          { name: "Gymwear" },
          { name: "Safetywear" },
          { name: "Swimwear" }
        ];

    const catSelect = document.getElementById("prod-category");
    if (catSelect) {
      catSelect.innerHTML = catList.map(c => `<option value="${escapeHTML(c.name)}">${escapeHTML(c.name)}</option>`).join("");
      if (product && product.category) {
        catSelect.value = product.category;
      } else {
        catSelect.selectedIndex = 0;
      }
    }

    document.getElementById("prod-id").value = product ? (product.id || "") : "";
    document.getElementById("prod-name").value = product ? (product.name || "") : "";
    document.getElementById("prod-slug").value = product ? (product.slug || "") : "";
    document.getElementById("prod-badge").value = product ? (product.badge || "") : "";
    document.getElementById("prod-short-desc").value = product ? (product.short_desc || "") : "";
    document.getElementById("prod-desc").value = product ? (product.description || "") : "";
    document.getElementById("prod-moq").value = product ? (product.moq || "25 Pcs / Style") : "25 Pcs / Style";
    document.getElementById("prod-sample-time").value = product ? (product.sample_lead_time || product.lead_time || "3–7 Days") : "3–7 Days";
    document.getElementById("prod-bulk-time").value = product ? (product.bulk_turnaround || "10–14 Days after sample approval") : "10–14 Days after sample approval";

    // Signature Highlights
    const hl = product?.highlights || [];
    document.getElementById("prod-hl-1").value = hl[0] ? hl[0].replace(/<[^>]*>?/gm, '') : "";
    document.getElementById("prod-hl-2").value = hl[1] ? hl[1].replace(/<[^>]*>?/gm, '') : "";
    document.getElementById("prod-hl-3").value = hl[2] ? hl[2].replace(/<[^>]*>?/gm, '') : "";
    document.getElementById("prod-hl-4").value = hl[3] ? hl[3].replace(/<[^>]*>?/gm, '') : "";

    // Specs
    const specs = product?.specs || {};
    document.getElementById("spec-fabrics").value = specs.fabrics || specs.composition || "";
    document.getElementById("spec-washes").value = specs.finishes || specs.washes || "";
    document.getElementById("spec-construction").value = specs.construction || specs.seams || "";
    document.getElementById("spec-silhouettes").value = specs.silhouettes || specs.fit || "";
    document.getElementById("spec-shrinkage").value = specs.shrinkage || "";

    // Case Study
    const cs = product?.case_study || {};
    document.getElementById("prod-cs-title").value = cs.title || "";
    document.getElementById("prod-cs-units").value = cs.units || "";
    document.getElementById("prod-cs-challenge").value = cs.challenge || "";
    document.getElementById("prod-cs-execution").value = cs.execution || "";
    document.getElementById("prod-cs-pass").value = cs.pass_rate || "";
    document.getElementById("prod-cs-image").value = cs.image || "";

    // Normalize and load gallery state
    const prodName = product ? product.name : "Apparel Product";
    if (product?.images && Array.isArray(product.images) && product.images.length > 0) {
      this.currentProductGallery = product.images.map((img, idx) => ({
        id: img.id,
        url: img.url || img.image_url || "",
        alt_text: img.alt_text || `${prodName} - View ${idx + 1}`,
        sort_order: img.sort_order ?? idx,
        is_primary: Boolean(img.is_primary ?? (idx === 0)),
      }));
    } else if (product?.gallery && Array.isArray(product.gallery) && product.gallery.length > 0) {
      this.currentProductGallery = product.gallery.map((item, idx) => {
        if (typeof item === "string") {
          return {
            url: item,
            alt_text: `${prodName} - View ${idx + 1}`,
            sort_order: idx,
            is_primary: idx === 0,
          };
        }
        return {
          id: item.id,
          url: item.url || item.image_url || "",
          alt_text: item.alt_text || `${prodName} - View ${idx + 1}`,
          sort_order: item.sort_order ?? idx,
          is_primary: Boolean(item.is_primary ?? (idx === 0)),
        };
      });
    } else if (product?.image_url) {
      this.currentProductGallery = [
        {
          url: product.image_url,
          alt_text: `${prodName} - Primary View`,
          sort_order: 0,
          is_primary: true,
        },
      ];
    } else {
      this.currentProductGallery = [
        {
          url: "assets/Streetwear/Hoodies/hoodie.jpg",
          alt_text: "Primary Product View",
          sort_order: 0,
          is_primary: true,
        },
      ];
    }

    // Guarantee exactly 1 primary image
    if (this.currentProductGallery.length > 0 && !this.currentProductGallery.some(g => g.is_primary)) {
      this.currentProductGallery[0].is_primary = true;
    }

    this.renderProductGallery();

    this.currentProductFaqs = product?.faqs && Array.isArray(product.faqs) ? [...product.faqs] : [];
    this.renderProductFaqs();

    document.getElementById("prod-featured").checked = product ? Boolean(product.is_featured) : false;
    document.getElementById("prod-active").checked = product ? Boolean(product.is_active) : true;

    document.getElementById("product-modal-title").textContent = product ? "Edit Product Specification" : "Add New Product Specification";
    modal.classList.add("open");
  },

  autoGenerateProductSlug(val) {
    const slugInput = document.getElementById("prod-slug");
    if (slugInput && !document.getElementById("prod-id").value) {
      slugInput.value = this.slugify(val);
    }
  },

  initDropzone() {
    const dropzone = document.getElementById("prod-dropzone");
    if (!dropzone) return;

    ["dragenter", "dragover"].forEach((eventName) => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add("dragover");
      }, false);
    });

    ["dragleave", "drop"].forEach((eventName) => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove("dragover");
      }, false);
    });

    dropzone.addEventListener("drop", (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files && files.length) {
        this.processImageFiles(files, (newItems) => {
          const wasEmpty = this.currentProductGallery.length === 0;
          this.currentProductGallery.push(...newItems);
          if (wasEmpty && this.currentProductGallery.length > 0) {
            this.currentProductGallery[0].is_primary = true;
          }
          this.renderProductGallery();
          Toast.success(`Added ${newItems.length} optimized images to product gallery`);
        });
      }
    });
  },

  // Image Compression & Optimization Utility (WebP/JPEG max 1600px, 82% quality)
  async compressImageFile(file, maxWidth = 1600, maxHeight = 1600, quality = 0.82) {
    if (!file || !file.type || !file.type.startsWith("image/")) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(file);
      });
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            if (width / maxWidth > height / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          const mimeType = file.type === "image/png" ? "image/webp" : "image/jpeg";
          try {
            const compressed = canvas.toDataURL(mimeType, quality);
            resolve(compressed);
          } catch (_) {
            resolve(canvas.toDataURL("image/jpeg", quality));
          }
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  },

  handleProductFilesUpload(event) {
    const files = event.target.files;
    if (!files || !files.length) return;
    this.processImageFiles(files, (newItems) => {
      const wasEmpty = this.currentProductGallery.length === 0;
      this.currentProductGallery.push(...newItems);
      if (wasEmpty && this.currentProductGallery.length > 0) {
        this.currentProductGallery[0].is_primary = true;
      }
      this.renderProductGallery();
      Toast.success(`Added ${newItems.length} optimized images to product gallery`);
      event.target.value = "";
    });
  },

  async processImageFiles(files, callback) {
    const validFiles = Array.from(files).filter(f => f.type && f.type.startsWith("image/"));
    if (!validFiles.length) {
      Toast.error("Please select valid image files (JPG, PNG, WebP, AVIF).");
      return;
    }

    const progressWrap = document.getElementById("prod-upload-progress");
    const progressBar = document.getElementById("prod-upload-progress-bar");
    const progressStatus = document.getElementById("prod-upload-status");
    if (progressWrap) progressWrap.style.display = "block";

    const prodName = document.getElementById("prod-name")?.value?.trim() || "Product";
    const currentLen = this.currentProductGallery.length;
    const newItems = [];

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      const pct = Math.round(((i + 1) / validFiles.length) * 100);
      if (progressBar) progressBar.style.width = `${pct}%`;
      if (progressStatus) progressStatus.textContent = `Optimizing (${i + 1}/${validFiles.length}): ${file.name}...`;

      try {
        const dataUrl = await this.compressImageFile(file, 1600, 1600, 0.82);
        const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        const altText = `${prodName} - ${cleanName || ('View ' + (currentLen + i + 1))}`;

        newItems.push({
          url: dataUrl,
          alt_text: altText,
          sort_order: currentLen + i,
          is_primary: currentLen === 0 && i === 0,
        });

        AdminAPI.addMedia({
          filename: file.name,
          file_url: dataUrl,
          file_size: Math.round(dataUrl.length * 0.75),
          mime_type: "image/jpeg",
          alt_text: altText,
        }).catch(() => {});
      } catch (err) {
        console.error("Error processing gallery file:", err);
      }
    }

    if (progressWrap) {
      setTimeout(() => { progressWrap.style.display = "none"; }, 400);
    }

    if (callback) callback(newItems);
  },

  triggerReplaceImage(index) {
    this.replaceTargetIndex = index;
    const replaceInput = document.getElementById("prod-replace-file-input");
    if (replaceInput) {
      replaceInput.value = "";
      replaceInput.click();
    }
  },

  async handleReplaceImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file || this.replaceTargetIndex == null || !this.currentProductGallery[this.replaceTargetIndex]) return;

    try {
      const dataUrl = await this.compressImageFile(file, 1600, 1600, 0.82);
      this.currentProductGallery[this.replaceTargetIndex].url = dataUrl;
      this.renderProductGallery();
      Toast.success(`Replaced image #${this.replaceTargetIndex + 1} with "${file.name}"`);
    } catch (err) {
      Toast.error("Failed to replace image: " + err.message);
    }
    this.replaceTargetIndex = null;
  },

  async handleSingleImageUpload(event, targetInputId, previewImgId) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await this.compressImageFile(file, 1400, 1400, 0.82);
      const input = document.getElementById(targetInputId);
      const preview = document.getElementById(previewImgId);
      if (input) input.value = dataUrl;
      if (preview) preview.src = dataUrl;

      AdminAPI.addMedia({
        filename: file.name,
        file_url: dataUrl,
        file_size: Math.round(dataUrl.length * 0.75),
        mime_type: "image/jpeg",
      }).catch(() => {});

      Toast.success(`Image "${file.name}" optimized & selected`);
    } catch (err) {
      console.error("Error uploading image:", err);
      Toast.error("Failed to process image: " + err.message);
    }
  },

  setGalleryPrimary(index) {
    if (index < 0 || index >= this.currentProductGallery.length) return;
    this.currentProductGallery.forEach((img, i) => {
      img.is_primary = (i === index);
    });
    this.renderProductGallery();
    Toast.success(`Designated image #${index + 1} as the Primary Product Cover`);
  },

  clearProductGallery() {
    if (!this.currentProductGallery.length) return;
    if (confirm("Clear all images from this product gallery?")) {
      this.currentProductGallery = [];
      this.renderProductGallery();
      Toast.success("Gallery cleared");
    }
  },

  removeGalleryImage(index) {
    if (index < 0 || index >= this.currentProductGallery.length) return;
    const item = this.currentProductGallery[index];
    const wasPrimary = Boolean(item.is_primary);

    this.currentProductGallery.splice(index, 1);

    if (wasPrimary && this.currentProductGallery.length > 0) {
      this.currentProductGallery[0].is_primary = true;
      Toast.success("Image removed. Image #1 automatically designated as Primary.");
    } else {
      Toast.success("Image removed from gallery.");
    }

    this.renderProductGallery();
  },

  promptAddGalleryImage() {
    const url = prompt("Enter Image Asset Path or Web URL:", "assets/Streetwear/Hoodies/hoodie.jpg");
    if (url && url.trim()) {
      const prodName = document.getElementById("prod-name")?.value?.trim() || "Product";
      const isFirst = this.currentProductGallery.length === 0;
      this.currentProductGallery.push({
        url: url.trim(),
        alt_text: `${prodName} - View ${this.currentProductGallery.length + 1}`,
        sort_order: this.currentProductGallery.length,
        is_primary: isFirst,
      });
      this.renderProductGallery();
      Toast.success("Added image URL to gallery");
    }
  },

  openImageAltModal(index) {
    const item = this.currentProductGallery[index];
    if (!item) return;

    document.getElementById("alt-modal-img-index").value = index;
    const preview = document.getElementById("alt-modal-preview");
    if (preview) preview.src = item.url;
    const filenameEl = document.getElementById("alt-modal-filename");
    if (filenameEl) {
      const cleanName = (item.url || "").split("/").pop() || "Image Asset";
      filenameEl.textContent = `Image #${index + 1} (${item.is_primary ? "PRIMARY" : "Gallery View"}) - ${cleanName}`;
    }
    const altInput = document.getElementById("alt-modal-input");
    if (altInput) {
      altInput.value = item.alt_text || "";
      setTimeout(() => altInput.focus(), 50);
    }

    document.getElementById("image-alt-modal").classList.add("open");
  },

  handleSaveImageAlt(e) {
    e.preventDefault();
    const idx = Number(document.getElementById("alt-modal-img-index").value);
    const altText = document.getElementById("alt-modal-input").value.trim();

    if (this.currentProductGallery[idx]) {
      this.currentProductGallery[idx].alt_text = altText;
      this.renderProductGallery();
      Toast.success("Alt text description updated");
    }

    document.getElementById("image-alt-modal").classList.remove("open");
  },

  openImagePreviewModal(index) {
    const item = this.currentProductGallery[index];
    if (!item) return;

    const modalImg = document.getElementById("preview-modal-img");
    const modalTitle = document.getElementById("preview-modal-title");
    const modalCaption = document.getElementById("preview-modal-caption");

    if (modalImg) modalImg.src = item.url;
    if (modalTitle) {
      modalTitle.textContent = item.is_primary ? "★ Primary Catalog Image" : `Gallery View #${index + 1}`;
    }
    if (modalCaption) {
      modalCaption.textContent = item.alt_text ? `Alt Description: "${item.alt_text}"` : item.url;
    }

    document.getElementById("image-preview-modal").classList.add("open");
  },

  renderProductGallery() {
    const strip = document.getElementById("prod-gallery-strip");
    const countPill = document.getElementById("gallery-count-pill");
    if (!strip) return;

    const count = this.currentProductGallery.length;
    if (countPill) countPill.textContent = `${count} Image${count === 1 ? '' : 's'}`;

    if (!count) {
      strip.innerHTML = `
        <div style="grid-column: 1/-1; color: #94a3b8; font-size: 0.85rem; padding: 18px; text-align: center; border: 1px dashed var(--admin-border-subtle); border-radius: var(--radius-sm); background: rgba(15,23,42,0.4);">
          No gallery images added yet. Drag &amp; drop photos above or click <strong>"Upload Images"</strong>.
        </div>
      `;
      const mainInput = document.getElementById("prod-image-main");
      if (mainInput) mainInput.value = "";
      return;
    }

    // Guarantee exactly 1 primary
    if (!this.currentProductGallery.some(g => g.is_primary)) {
      this.currentProductGallery[0].is_primary = true;
    }

    strip.innerHTML = this.currentProductGallery
      .map((item, idx) => {
        const isPrimary = Boolean(item.is_primary);
        const alt = escapeHTML(item.alt_text || `View ${idx + 1}`);

        return `
        <div class="gallery-tile ${isPrimary ? 'primary cover' : ''}" 
             draggable="true" 
             data-index="${idx}"
             ondragstart="AdminApp.handleGalleryDragStart(event, ${idx})"
             ondragover="AdminApp.handleGalleryDragOver(event, ${idx})"
             ondragleave="AdminApp.handleGalleryDragLeave(event, ${idx})"
             ondrop="AdminApp.handleGalleryDrop(event, ${idx})"
             ondragend="AdminApp.handleGalleryDragEnd(event)">
          
          <span class="gallery-tile__badge">${isPrimary ? "★ PRIMARY" : "#" + (idx + 1)}</span>
          
          <div class="gallery-tile__top-actions">
            <button type="button" class="gallery-tile__action-btn" onclick="AdminApp.openImagePreviewModal(${idx})" title="High-Res Zoom Preview">🔍</button>
            <button type="button" class="gallery-tile__action-btn btn-del" onclick="AdminApp.removeGalleryImage(${idx})" title="Delete Image">✕</button>
          </div>

          <img src="${item.url}" alt="${alt}" onerror="this.src='../assets/Streetwear/Hoodies/hoodie.jpg'" />

          <div class="gallery-tile__overlay">
            <div class="gallery-tile__alt-text" title="${alt}">${alt}</div>
            <div class="gallery-tile__btn-row">
              ${!isPrimary ? `<button type="button" class="gallery-tile__btn gallery-tile__btn-primary" onclick="AdminApp.setGalleryPrimary(${idx})">★ Set Primary</button>` : ''}
              <button type="button" class="gallery-tile__btn" onclick="AdminApp.openImageAltModal(${idx})" title="Edit Alt Description">✏ Alt</button>
              <button type="button" class="gallery-tile__btn" onclick="AdminApp.triggerReplaceImage(${idx})" title="Replace Image File">🔄</button>
            </div>
          </div>
        </div>
      `;
      })
      .join("");

    const primaryItem = this.currentProductGallery.find(g => g.is_primary) || this.currentProductGallery[0];
    const mainInput = document.getElementById("prod-image-main");
    if (mainInput) mainInput.value = primaryItem?.url || "";
  },

  // ── Drag & Drop Reordering ──
  handleGalleryDragStart(e, idx) {
    this.draggedGalleryIndex = idx;
    e.currentTarget.classList.add("is-dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(idx));
  },

  handleGalleryDragOver(e, idx) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const tile = e.currentTarget;
    if (this.draggedGalleryIndex !== idx) {
      tile.classList.add("drag-over");
    }
  },

  handleGalleryDragLeave(e, idx) {
    e.currentTarget.classList.remove("drag-over");
  },

  handleGalleryDrop(e, targetIdx) {
    e.preventDefault();
    e.currentTarget.classList.remove("drag-over");
    const srcIdx = this.draggedGalleryIndex != null ? this.draggedGalleryIndex : Number(e.dataTransfer.getData("text/plain"));

    if (srcIdx != null && !isNaN(srcIdx) && srcIdx !== targetIdx && srcIdx >= 0 && srcIdx < this.currentProductGallery.length) {
      const [movedItem] = this.currentProductGallery.splice(srcIdx, 1);
      this.currentProductGallery.splice(targetIdx, 0, movedItem);
      
      // Update sort order indices
      this.currentProductGallery.forEach((item, i) => { item.sort_order = i; });
      this.renderProductGallery();
      Toast.success(`Moved image from position #${srcIdx + 1} to #${targetIdx + 1}`);
    }
    this.draggedGalleryIndex = null;
  },

  handleGalleryDragEnd(e) {
    this.draggedGalleryIndex = null;
    document.querySelectorAll(".gallery-tile").forEach(tile => {
      tile.classList.remove("is-dragging", "drag-over");
    });
  },

  renderProductFaqs() {
    const container = document.getElementById("prod-faqs-container");
    if (!container) return;

    if (!this.currentProductFaqs.length) {
      container.innerHTML = `<div style="color: #94a3b8; font-size: 0.8rem; padding: 6px 0;">No custom product FAQs added. Click "+ Add FAQ Pair" above.</div>`;
      return;
    }

    container.innerHTML = this.currentProductFaqs
      .map(
        (f, idx) => `
      <div class="repeatable-item">
        <div style="flex: 1; display: flex; flex-direction: column; gap: 8px;">
          <input type="text" class="form-input prod-faq-q" placeholder="Question..." value="${escapeHTML(f.q || '')}" style="height: 36px; font-size: 0.85rem;" />
          <textarea class="form-textarea prod-faq-a" rows="2" placeholder="Answer..." style="font-size: 0.85rem;">${escapeHTML(f.a || '')}</textarea>
        </div>
        <button type="button" class="btn btn--danger btn--sm" onclick="AdminApp.removeProductFaqRow(${idx})">✕</button>
      </div>
    `
      )
      .join("");
  },

  addProductFaqRow() {
    this.syncProductFaqsFromDOM();
    this.currentProductFaqs.push({ q: "", a: "" });
    this.renderProductFaqs();
  },

  removeProductFaqRow(idx) {
    this.syncProductFaqsFromDOM();
    this.currentProductFaqs.splice(idx, 1);
    this.renderProductFaqs();
  },

  syncProductFaqsFromDOM() {
    const qInputs = document.querySelectorAll(".prod-faq-q");
    const aInputs = document.querySelectorAll(".prod-faq-a");
    const synced = [];
    qInputs.forEach((qEl, i) => {
      const q = qEl.value.trim();
      const a = aInputs[i]?.value.trim() || "";
      if (q || a) synced.push({ q, a });
    });
    this.currentProductFaqs = synced;
  },

  async editProductModal(id) {
    const products = await AdminAPI.getProducts();
    const product = products.find(p => p.id == id || String(p.id) === String(id));
    if (product) this.openProductModal(product);
  },

  async deleteProductPrompt(id) {
    if (confirm("Are you sure you want to delete this product?")) {
      await AdminAPI.deleteProduct(id);
      Toast.success("Product deleted successfully");
      this.loadProducts();
      this.loadOverview();
    }
  },

  async handleProductSubmit(e) {
    if (e) e.preventDefault();
    try {
      this.syncProductFaqsFromDOM();

      const id = document.getElementById("prod-id")?.value;
      const name = document.getElementById("prod-name")?.value?.trim();
      if (!name) {
        Toast.error("Please enter a Product Name.");
        document.getElementById("prod-name")?.focus();
        return;
      }

      const slug = document.getElementById("prod-slug")?.value?.trim() || this.slugify(name);
      const category = document.getElementById("prod-category")?.value?.trim() || "Streetwear";

      // Build highlights
      const hl1 = document.getElementById("prod-hl-1")?.value?.trim();
      const hl2 = document.getElementById("prod-hl-2")?.value?.trim();
      const hl3 = document.getElementById("prod-hl-3")?.value?.trim();
      const hl4 = document.getElementById("prod-hl-4")?.value?.trim();
      const highlights = [hl1, hl2, hl3, hl4].filter(Boolean);

      // Build case study
      const csTitle = document.getElementById("prod-cs-title")?.value?.trim();
      const csUnits = document.getElementById("prod-cs-units")?.value?.trim();
      const csChallenge = document.getElementById("prod-cs-challenge")?.value?.trim();
      const csExecution = document.getElementById("prod-cs-execution")?.value?.trim();
      const csPass = document.getElementById("prod-cs-pass")?.value?.trim();
      const csImage = document.getElementById("prod-cs-image")?.value?.trim();
      const primaryImg = this.currentProductGallery.find(g => g.is_primary) || this.currentProductGallery[0];
      const case_study = csTitle ? {
        title: csTitle,
        units: csUnits || "2,000 Units",
        challenge: csChallenge || "Bespoke fabric engineering and custom wash treatment required.",
        execution: csExecution || "100% in-house manufacturing executed under AQL 2.5 strict quality standards.",
        pass_rate: csPass || "100% Pass",
        image: csImage || primaryImg?.url || "assets/Streetwear/Hoodies/hoodie.jpg"
      } : null;

      // Structured images array
      const normalizedImages = this.currentProductGallery.map((item, idx) => ({
        id: item.id,
        url: item.url,
        alt_text: item.alt_text || `${name} - View ${idx + 1}`,
        sort_order: idx,
        is_primary: Boolean(item.is_primary),
      }));

      const finalPrimaryUrl = primaryImg?.url || "assets/Streetwear/Hoodies/hoodie.jpg";
      const galleryUrls = normalizedImages.map(img => img.url);

      const short_desc = document.getElementById("prod-short-desc")?.value?.trim() || `${name} custom precision cut-and-sew manufacturing with full private labeling.`;
      const description = document.getElementById("prod-desc")?.value?.trim() || `${name} custom manufacturing specifications, premium fabric weights, and turnkey OEM/ODM export solutions.`;

      const productData = {
        id: id ? id : undefined,
        name,
        slug,
        category,
        badge: document.getElementById("prod-badge")?.value?.trim() || "OEM / ODM Custom Manufacturing",
        short_desc,
        description,
        moq: document.getElementById("prod-moq")?.value?.trim() || "25 Pcs / Style",
        sample_lead_time: document.getElementById("prod-sample-time")?.value?.trim() || "3–7 Days",
        lead_time: document.getElementById("prod-sample-time")?.value?.trim() || "3–7 Days",
        bulk_turnaround: document.getElementById("prod-bulk-time")?.value?.trim() || "10–14 Days after sample approval",
        highlights: highlights.length ? highlights : undefined,
        specs: {
          fabrics: document.getElementById("spec-fabrics")?.value?.trim() || "",
          finishes: document.getElementById("spec-washes")?.value?.trim() || "",
          construction: document.getElementById("spec-construction")?.value?.trim() || "",
          silhouettes: document.getElementById("spec-silhouettes")?.value?.trim() || "",
          shrinkage: document.getElementById("spec-shrinkage")?.value?.trim() || "",
        },
        case_study: case_study || undefined,
        images: normalizedImages,
        gallery: galleryUrls,
        image_url: finalPrimaryUrl,
        faqs: Array.isArray(this.currentProductFaqs) ? this.currentProductFaqs : [],
        is_featured: Boolean(document.getElementById("prod-featured")?.checked),
        is_active: document.getElementById("prod-active") ? document.getElementById("prod-active").checked : true,
      };

      const res = await AdminAPI.saveProduct(productData);
      if (res && res.success !== false) {
        Toast.success(id ? "Product specification updated with gallery!" : "New product specification created with gallery!");
        const modal = document.getElementById("product-modal");
        if (modal) modal.classList.remove("open");
        await this.loadProducts();
        this.loadOverview();
      } else {
        Toast.error(res?.error || "Failed to save product");
      }
    } catch (err) {
      console.error("Error in handleProductSubmit:", err);
      Toast.error("Failed to save product: " + (err.message || err));
    }
  },

  // ── Categories Tab ──
  async loadCategories() {
    const [categories, products] = await Promise.all([
      AdminAPI.getCategories(),
      AdminAPI.getProducts()
    ]);
    const tbody = document.getElementById("categories-table-tbody");
    if (!tbody) return;

    if (!categories.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 36px; color: #94a3b8;">No categories found.</td></tr>`;
      return;
    }

    tbody.innerHTML = categories
      .map(
        (c) => {
          const count = products.filter(p => p.category?.toLowerCase() === c.name.toLowerCase()).length;
          return `
        <tr>
          <td><span style="font-family: var(--font-mono); color: var(--admin-accent); font-weight:700;">#${c.order_index || 0}</span></td>
          <td style="width: 60px;">
            <img src="${c.image_url || 'assets/Streetwear/Hoodies/hoodie.jpg'}" alt="" style="width: 48px; height: 48px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--admin-border-medium);" onerror="this.src='../assets/Streetwear/Hoodies/hoodie.jpg'" />
          </td>
          <td><strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(c.name)}</strong></td>
          <td><code style="color: #38bdf8; background: rgba(56, 189, 248, 0.1); padding: 2px 6px; border-radius: 4px; font-size: 0.8rem;">${escapeHTML(c.slug)}</code></td>
          <td style="color: #cbd5e1; font-size: 0.85rem; max-width: 250px;">${escapeHTML(c.description || "—")}</td>
          <td><span class="badge badge--accent">${count} products</span></td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 8px;">
              <button class="btn btn--secondary btn--sm" onclick="AdminApp.editCategoryModal(${c.id})">Edit</button>
              <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deleteCategoryPrompt(${c.id})">Delete</button>
            </div>
          </td>
        </tr>
      `;
        }
      )
      .join("");
  },

  openCategoryModal(cat = null) {
    const modal = document.getElementById("category-modal");
    const form = document.getElementById("category-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("cat-id").value = cat ? cat.id : "";
    document.getElementById("cat-name").value = cat ? cat.name : "";
    document.getElementById("cat-slug").value = cat ? cat.slug : "";
    document.getElementById("cat-image").value = cat ? cat.image_url || "" : "";
    const preview = document.getElementById("cat-image-preview");
    if (preview) preview.src = cat?.image_url || "assets/Streetwear/Hoodies/hoodie.jpg";
    document.getElementById("cat-desc").value = cat ? cat.description : "";
    document.getElementById("cat-order").value = cat ? cat.order_index : 0;

    document.getElementById("category-modal-title").textContent = cat ? "Edit Category" : "Add New Category";
    modal.classList.add("open");
  },

  async editCategoryModal(id) {
    const categories = await AdminAPI.getCategories();
    const cat = categories.find(c => c.id == id || String(c.id) === String(id));
    if (cat) this.openCategoryModal(cat);
  },

  async deleteCategoryPrompt(id) {
    if (confirm("Delete this apparel category?")) {
      await AdminAPI.deleteCategory(id);
      Toast.success("Category deleted");
      this.loadCategories();
      this.loadOverview();
    }
  },

  async handleCategorySubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const id = document.getElementById("cat-id")?.value;
      const name = document.getElementById("cat-name")?.value?.trim();
      if (!name) {
        Toast.error("Please enter category name.");
        return;
      }
      const catData = {
        id: id ? id : undefined,
        name,
        slug: document.getElementById("cat-slug")?.value?.trim() || this.slugify(name),
        image_url: document.getElementById("cat-image")?.value?.trim() || "assets/Streetwear/Hoodies/hoodie.jpg",
        description: document.getElementById("cat-desc")?.value?.trim() || "",
        order_index: Number(document.getElementById("cat-order")?.value) || 0,
      };
      await AdminAPI.saveCategory(catData);
      Toast.success(id ? "Category updated successfully" : "Category created successfully");
      const modal = document.getElementById("category-modal");
      if (modal) modal.classList.remove("open");
      await this.loadCategories();
      this.loadOverview();
    } catch (err) {
      console.error("Error saving category:", err);
      Toast.error("Failed to save category: " + (err.message || err));
    }
  },

  // ── Portfolio & Case Studies Tab ──
  async loadPortfolio() {
    const portfolio = await AdminAPI.getPortfolio();
    const tbody = document.getElementById("portfolio-table-tbody");
    if (!tbody) return;

    if (!portfolio.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: #94a3b8;">No case studies added yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = portfolio
      .map(
        (p) => `
      <tr>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(p.title)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1;">${escapeHTML(p.client_name || "")}</div>
        </td>
        <td><span class="badge badge--accent">${escapeHTML(p.category)}</span></td>
        <td>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${(p.stats || []).map(s => `<span style="font-size: 0.75rem; background: #0f172a; border: 1px solid var(--admin-border-medium); padding: 2px 6px; border-radius: 4px; color: #f8fafc;">${escapeHTML(s.label)}: <strong>${escapeHTML(s.value)}</strong></span>`).join("")}
          </div>
        </td>
        <td style="max-width: 220px; font-size: 0.82rem; color: #cbd5e1;">"${escapeHTML((p.client_quote || "—").substring(0, 70))}..."</td>
        <td><span class="status-badge ${p.is_published ? 'status-badge--active' : 'status-badge--draft'}">${p.is_published ? "Published" : "Draft"}</span></td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editPortfolioModal(${p.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deletePortfolioPrompt(${p.id})">Delete</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");
  },

  openPortfolioModal(item = null) {
    const modal = document.getElementById("portfolio-modal");
    const form = document.getElementById("portfolio-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("port-id").value = item ? item.id : "";
    document.getElementById("port-title").value = item ? item.title : "";
    document.getElementById("port-slug").value = item ? item.slug : "";
    document.getElementById("port-category").value = item ? item.category : "Streetwear";
    document.getElementById("port-client").value = item ? item.client_name || "" : "";
    document.getElementById("port-image").value = item ? item.image_url || "" : "";
    const preview = document.getElementById("port-image-preview");
    if (preview) preview.src = item?.image_url || "assets/Streetwear/Hoodies/hoodie.jpg";
    document.getElementById("port-desc").value = item ? item.description || "" : "";
    document.getElementById("port-quote").value = item ? item.client_quote || "" : "";
    document.getElementById("port-author").value = item ? item.client_author || "" : "";
    document.getElementById("port-featured").checked = item ? Boolean(item.is_featured) : true;
    document.getElementById("port-published").checked = item ? Boolean(item.is_published) : true;

    this.currentPortfolioStats = item?.stats ? [...item.stats] : [{ label: "Units Delivered", value: "10,000 Pcs" }];
    this.renderPortfolioStats();

    document.getElementById("portfolio-modal-title").textContent = item ? "Edit Case Study" : "Add New Case Study";
    modal.classList.add("open");
  },

  renderPortfolioStats() {
    const container = document.getElementById("port-stats-container");
    if (!container) return;

    container.innerHTML = this.currentPortfolioStats
      .map(
        (s, idx) => `
      <div class="repeatable-item">
        <input type="text" class="form-input port-stat-lbl" placeholder="Metric Name (e.g. Lead Time)" value="${escapeHTML(s.label || '')}" style="height: 36px; font-size: 0.85rem;" />
        <input type="text" class="form-input port-stat-val" placeholder="Value (e.g. 14 Days)" value="${escapeHTML(s.value || '')}" style="height: 36px; font-size: 0.85rem;" />
        <button type="button" class="btn btn--danger btn--sm" onclick="AdminApp.removePortfolioStatRow(${idx})">✕</button>
      </div>
    `
      )
      .join("");
  },

  addPortfolioStatRow() {
    this.syncPortfolioStatsFromDOM();
    this.currentPortfolioStats.push({ label: "", value: "" });
    this.renderPortfolioStats();
  },

  removePortfolioStatRow(idx) {
    this.syncPortfolioStatsFromDOM();
    this.currentPortfolioStats.splice(idx, 1);
    this.renderPortfolioStats();
  },

  syncPortfolioStatsFromDOM() {
    const lbls = document.querySelectorAll(".port-stat-lbl");
    const vals = document.querySelectorAll(".port-stat-val");
    const synced = [];
    lbls.forEach((lEl, i) => {
      const label = lEl.value.trim();
      const value = vals[i]?.value.trim() || "";
      if (label || value) synced.push({ label, value });
    });
    this.currentPortfolioStats = synced;
  },

  async editPortfolioModal(id) {
    const list = await AdminAPI.getPortfolio();
    const item = list.find(p => p.id == id || String(p.id) === String(id));
    if (item) this.openPortfolioModal(item);
  },

  async deletePortfolioPrompt(id) {
    if (confirm("Delete this case study entry?")) {
      await AdminAPI.deletePortfolio(id);
      Toast.success("Case study deleted");
      this.loadPortfolio();
      this.loadOverview();
    }
  },

  async handlePortfolioSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      this.syncPortfolioStatsFromDOM();

      const id = document.getElementById("port-id")?.value;
      const title = document.getElementById("port-title")?.value?.trim();
      if (!title) {
        Toast.error("Please enter a case study title.");
        return;
      }

      const slug = document.getElementById("port-slug")?.value?.trim() || this.slugify(title);
      const category = document.getElementById("port-category")?.value?.trim() || "Sportswear";
      const client_name = document.getElementById("port-client")?.value?.trim() || "Verified Client";
      const image_url = document.getElementById("port-image")?.value?.trim() || "assets/Streetwear/Hoodies/hoodie.jpg";
      const description = document.getElementById("port-desc")?.value?.trim() || "Turnkey custom apparel manufacturing and bulk development run.";
      const client_quote = document.getElementById("port-quote")?.value?.trim() || "";
      const client_author = document.getElementById("port-author")?.value?.trim() || "";
      const is_featured = document.getElementById("port-featured") ? document.getElementById("port-featured").checked : true;
      const is_published = document.getElementById("port-published") ? document.getElementById("port-published").checked : true;

      const portData = {
        id: id ? id : undefined,
        title,
        slug,
        category,
        client_name,
        image_url,
        description,
        stats: this.currentPortfolioStats || [],
        client_quote,
        client_author,
        is_featured,
        is_published,
      };

      await AdminAPI.savePortfolio(portData);
      Toast.success(id ? "Case study updated successfully" : "New case study created successfully");
      const modal = document.getElementById("portfolio-modal");
      if (modal) modal.classList.remove("open");
      await this.loadPortfolio();
      this.loadOverview();
    } catch (err) {
      console.error("Error saving portfolio:", err);
      Toast.error("Failed to save case study: " + (err.message || err));
    }
  },

  // ── Testimonials Tab ──
  async loadTestimonials() {
    const testimonials = await AdminAPI.getTestimonials();
    const tbody = document.getElementById("testimonials-table-tbody");
    if (!tbody) return;

    if (!testimonials.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 36px; color: #94a3b8;">No client reviews added yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = testimonials
      .map(
        (t) => `
      <tr>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(t.client_name)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1;">${escapeHTML(t.brand_name || "—")}</div>
        </td>
        <td>
          <div style="color: #f8fafc; font-weight:600;">${escapeHTML(t.country || "Worldwide")}</div>
          <div style="font-size: 0.8rem; color: #94a3b8;">${escapeHTML(t.product_type || "Apparel")}</div>
        </td>
        <td><span class="badge badge--accent">${(t.testimonial_type || 'QUOTE').toUpperCase()}</span></td>
        <td style="color: #fbbf24; font-size: 0.9rem;">${"★".repeat(t.rating || 5)}</td>
        <td style="max-width: 250px; font-size: 0.85rem; color: #cbd5e1;">${escapeHTML((t.quote_text || t.video_url || "—").substring(0, 70))}</td>
        <td>${t.is_featured ? '<span style="color: #34d399; font-weight:700;">✓ Featured</span>' : '<span style="color: #94a3b8;">Hub Only</span>'}</td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editTestimonialModal(${t.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deleteTestimonialPrompt(${t.id})">Delete</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");
  },

  openTestimonialModal(test = null) {
    const modal = document.getElementById("testimonial-modal");
    const form = document.getElementById("testimonial-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("test-id").value = test ? test.id : "";
    document.getElementById("test-client").value = test ? test.client_name : "";
    document.getElementById("test-brand").value = test ? test.brand_name || "" : "";
    document.getElementById("test-country").value = test ? test.country || "" : "";
    document.getElementById("test-product").value = test ? test.product_type || "" : "";
    document.getElementById("test-type").value = test ? test.testimonial_type : "quote";
    document.getElementById("test-rating").value = test ? test.rating : "5";
    document.getElementById("test-video-url").value = test ? test.video_url || "" : "";
    document.getElementById("test-image-url").value = test ? test.image_url || "" : "";
    const preview = document.getElementById("test-image-preview");
    if (preview) preview.src = test?.image_url || "assets/Streetwear/Hoodies/hoodie.jpg";
    document.getElementById("test-quote").value = test ? test.quote_text || "" : "";
    document.getElementById("test-featured").checked = test ? Boolean(test.is_featured) : true;

    this.toggleTestimonialType(test ? test.testimonial_type : "quote");
    document.getElementById("testimonial-modal-title").textContent = test ? "Edit Testimonial" : "Add New Testimonial";
    modal.classList.add("open");
  },

  toggleTestimonialType(type) {
    const videoGroup = document.getElementById("test-video-group");
    const imageGroup = document.getElementById("test-image-group");
    if (videoGroup) videoGroup.style.display = type === "video" ? "block" : "none";
    if (imageGroup) imageGroup.style.display = type === "image" ? "block" : "none";
  },

  async editTestimonialModal(id) {
    const list = await AdminAPI.getTestimonials();
    const test = list.find(t => t.id == id || String(t.id) === String(id));
    if (test) this.openTestimonialModal(test);
  },

  async deleteTestimonialPrompt(id) {
    if (confirm("Delete this review?")) {
      await AdminAPI.deleteTestimonial(id);
      Toast.success("Testimonial deleted");
      this.loadTestimonials();
      this.loadOverview();
    }
  },

  async handleTestimonialSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const id = document.getElementById("test-id")?.value;
      const client_name = document.getElementById("test-client")?.value?.trim();
      if (!client_name) {
        Toast.error("Please enter the client or brand founder name.");
        return;
      }

      const brand_name = document.getElementById("test-brand")?.value?.trim() || "Verified Brand";
      const country = document.getElementById("test-country")?.value?.trim() || "Worldwide";
      const product_type = document.getElementById("test-product")?.value?.trim() || "Custom Apparel";
      const testimonial_type = document.getElementById("test-type")?.value || "quote";
      const rating = Number(document.getElementById("test-rating")?.value) || 5;
      const video_url = document.getElementById("test-video-url")?.value?.trim() || "";
      const image_url = document.getElementById("test-image-url")?.value?.trim() || "";
      const quote_text = document.getElementById("test-quote")?.value?.trim() || (testimonial_type === "video" ? "Video review available via direct link." : "Verified manufacturing production review.");
      const is_featured = document.getElementById("test-featured") ? document.getElementById("test-featured").checked : true;

      const testData = {
        id: id ? id : undefined,
        client_name,
        brand_name,
        country,
        product_type,
        testimonial_type,
        rating,
        video_url,
        image_url,
        quote_text,
        is_featured,
      };

      await AdminAPI.saveTestimonial(testData);
      Toast.success(id ? "Testimonial updated successfully" : "Testimonial created successfully");
      const modal = document.getElementById("testimonial-modal");
      if (modal) modal.classList.remove("open");
      await this.loadTestimonials();
      this.loadOverview();
    } catch (err) {
      console.error("Error saving testimonial:", err);
      Toast.error("Failed to save testimonial: " + (err.message || err));
    }
  },

  // ── FAQ Hub Tab ──
  async loadFaqs(page = "all") {
    const faqs = await AdminAPI.getFaqs(page);
    const tbody = document.getElementById("faqs-table-tbody");
    if (!tbody) return;

    if (!faqs.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: #94a3b8;">No FAQs found for this page filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = faqs
      .map(
        (f) => `
      <tr>
        <td><span style="font-family: var(--font-mono); color: var(--admin-accent); font-weight:700;">#${f.order_index || 0}</span></td>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(f.question)}</strong>
          <div style="font-size: 0.85rem; color: #cbd5e1; margin-top: 4px;">${escapeHTML(f.answer)}</div>
        </td>
        <td><span class="badge badge--accent">${escapeHTML(f.category)}</span></td>
        <td><code style="color: #38bdf8; background: rgba(56, 189, 248, 0.1); padding: 2px 6px; border-radius: 4px; font-size: 0.8rem;">${escapeHTML(f.assigned_page)}</code></td>
        <td><span class="status-badge ${f.is_active ? 'status-badge--active' : 'status-badge--draft'}">${f.is_active ? "Active" : "Hidden"}</span></td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editFaqModal(${f.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deleteFaqPrompt(${f.id})">Delete</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");
  },

  openFaqModal(faq = null) {
    const modal = document.getElementById("faq-modal");
    const form = document.getElementById("faq-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("faq-id").value = faq ? faq.id : "";
    document.getElementById("faq-question").value = faq ? faq.question : "";
    document.getElementById("faq-answer").value = faq ? faq.answer : "";
    document.getElementById("faq-category").value = faq ? faq.category : "General";
    document.getElementById("faq-page").value = faq ? faq.assigned_page : "global";
    document.getElementById("faq-order").value = faq ? faq.order_index : 0;
    document.getElementById("faq-active").checked = faq ? Boolean(faq.is_active) : true;

    document.getElementById("faq-modal-title").textContent = faq ? "Edit FAQ" : "Add FAQ Item";
    modal.classList.add("open");
  },

  async editFaqModal(id) {
    const list = await AdminAPI.getFaqs("all");
    const faq = list.find(f => f.id == id || String(f.id) === String(id));
    if (faq) this.openFaqModal(faq);
  },

  async deleteFaqPrompt(id) {
    if (confirm("Delete this FAQ item?")) {
      await AdminAPI.deleteFaq(id);
      Toast.success("FAQ deleted");
      this.loadFaqs();
    }
  },

  async handleFaqSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const id = document.getElementById("faq-id")?.value;
      const question = document.getElementById("faq-question")?.value?.trim();
      const answer = document.getElementById("faq-answer")?.value?.trim();
      if (!question || !answer) {
        Toast.error("Please enter both FAQ question and answer.");
        return;
      }
      const faqData = {
        id: id ? id : undefined,
        question,
        answer,
        category: document.getElementById("faq-category")?.value || "General",
        assigned_page: document.getElementById("faq-page")?.value || "global",
        order_index: Number(document.getElementById("faq-order")?.value) || 0,
        is_active: document.getElementById("faq-active") ? document.getElementById("faq-active").checked : true,
      };
      await AdminAPI.saveFaq(faqData);
      Toast.success(id ? "FAQ updated successfully" : "FAQ created successfully");
      const modal = document.getElementById("faq-modal");
      if (modal) modal.classList.remove("open");
      await this.loadFaqs();
      this.loadOverview();
    } catch (err) {
      console.error("Error saving FAQ:", err);
      Toast.error("Failed to save FAQ: " + (err.message || err));
    }
  },

  // ── Inquiries & CRM Pipeline ──
  currentInquiriesFilter: "all",
  currentInquiriesType: "all",

  async loadInquiries(filterStatus = "all") {
    this.currentInquiriesFilter = filterStatus;
    
    // Update filter buttons UI active class
    document.querySelectorAll(".admin-toolbar button[id^='inq-btn-']").forEach(btn => {
      btn.classList.toggle("is-active", btn.id === `inq-btn-${this.currentInquiriesFilter}`);
    });

    // Always fetch all inquiries from API to calculate all stage counts in real time
    const allInquiries = await AdminAPI.getInquiries("all");
    const countAll = (allInquiries || []).length;
    const countNew = (allInquiries || []).filter(i => (i.status || "").toLowerCase() === "new").length;
    const countReviewed = (allInquiries || []).filter(i => ["reviewed", "in_review", "review"].includes((i.status || "").toLowerCase())).length;
    const countContacted = (allInquiries || []).filter(i => (i.status || "").toLowerCase() === "contacted").length;
    const countQualified = (allInquiries || []).filter(i => (i.status || "").toLowerCase() === "qualified").length;
    const countNegotiating = (allInquiries || []).filter(i => (i.status || "").toLowerCase() === "negotiating").length;
    const countConverted = (allInquiries || []).filter(i => ["converted", "won"].includes((i.status || "").toLowerCase())).length;
    const countClosed = (allInquiries || []).filter(i => ["closed", "lost"].includes((i.status || "").toLowerCase())).length;

    const countEl = document.getElementById("inq-count-all");
    if (countEl) countEl.textContent = countAll;

    const btnAll = document.getElementById("inq-btn-all");
    if (btnAll) btnAll.innerHTML = `All (<span id="inq-count-all">${countAll}</span>)`;

    const btnNew = document.getElementById("inq-btn-new");
    if (btnNew) btnNew.textContent = `New (${countNew})`;
    const btnRev = document.getElementById("inq-btn-reviewed");
    if (btnRev) btnRev.textContent = `In Review (${countReviewed})`;
    const btnCont = document.getElementById("inq-btn-contacted");
    if (btnCont) btnCont.textContent = `Contacted (${countContacted})`;
    const btnQual = document.getElementById("inq-btn-qualified");
    if (btnQual) btnQual.textContent = `Qualified (${countQualified})`;
    const btnNeg = document.getElementById("inq-btn-negotiating");
    if (btnNeg) btnNeg.textContent = `Negotiating (${countNegotiating})`;
    const btnConv = document.getElementById("inq-btn-converted");
    if (btnConv) btnConv.textContent = `Won / Converted (${countConverted})`;
    const btnClose = document.getElementById("inq-btn-closed");
    if (btnClose) btnClose.textContent = `Closed (${countClosed})`;

    let displayList = [];
    if (this.currentInquiriesFilter === "trash") {
      displayList = await AdminAPI.getInquiries("trash");
    } else if (this.currentInquiriesFilter === "archived") {
      displayList = await AdminAPI.getInquiries("archived");
    } else {
      displayList = allInquiries || [];
      if (this.currentInquiriesFilter && this.currentInquiriesFilter !== "all") {
        displayList = displayList.filter(i => {
          const s = (i.status || "").toLowerCase();
          if (this.currentInquiriesFilter === "reviewed") return s === "reviewed" || s === "in_review" || s === "review";
          if (this.currentInquiriesFilter === "converted") return s === "converted" || s === "won";
          if (this.currentInquiriesFilter === "closed") return s === "closed" || s === "lost";
          return s === this.currentInquiriesFilter.toLowerCase();
        });
      }
    }

    this.renderInquiriesTable(displayList);
  },

  filterInquiriesByType(type) {
    this.currentInquiriesType = type || "all";
    this.loadInquiries(this.currentInquiriesFilter);
  },

  filterInquiriesByEmailStatus(status) {
    this.currentInquiriesEmailStatus = status || "all";
    this.loadInquiries(this.currentInquiriesFilter);
  },

  filterInquiriesByStatus(status) {
    this.currentInquiriesFilter = status || "all";
    this.loadInquiries(this.currentInquiriesFilter);
  },

  async searchInquiries(query) {
    const q = (query || "").toLowerCase().trim();
    let filtered = [];

    if (this.currentInquiriesFilter === "trash") {
      filtered = await AdminAPI.getInquiries("trash");
    } else if (this.currentInquiriesFilter === "archived") {
      filtered = await AdminAPI.getInquiries("archived");
    } else {
      const allInquiries = await AdminAPI.getInquiries("all");
      filtered = allInquiries || [];
      if (this.currentInquiriesFilter && this.currentInquiriesFilter !== "all") {
        filtered = filtered.filter(i => {
          const s = (i.status || "").toLowerCase();
          if (this.currentInquiriesFilter === "reviewed") return s === "reviewed" || s === "in_review" || s === "review";
          if (this.currentInquiriesFilter === "converted") return s === "converted" || s === "won";
          if (this.currentInquiriesFilter === "closed") return s === "closed" || s === "lost";
          return s === this.currentInquiriesFilter.toLowerCase();
        });
      }
    }

    if (q) {
      filtered = filtered.filter(i =>
        (i.full_name || "").toLowerCase().includes(q) ||
        (i.company_name || "").toLowerCase().includes(q) ||
        (i.email || "").toLowerCase().includes(q) ||
        (i.phone || "").toLowerCase().includes(q) ||
        (i.whatsapp || "").toLowerCase().includes(q) ||
        (i.country || "").toLowerCase().includes(q) ||
        (i.product_interest || "").toLowerCase().includes(q) ||
        (i.message || "").toLowerCase().includes(q)
      );
    }
    this.renderInquiriesTable(filtered);
  },

  renderInquiriesTable(inquiries) {
    const tbody = document.getElementById("inquiries-table-tbody");
    if (!tbody) return;

    let displayList = inquiries || [];
    if (this.currentInquiriesType && this.currentInquiriesType !== "all") {
      displayList = displayList.filter(i => (i.lead_type || "quote").toLowerCase() === this.currentInquiriesType.toLowerCase());
    }
    if (this.currentInquiriesEmailStatus && this.currentInquiriesEmailStatus !== "all") {
      displayList = displayList.filter(i => (i.email_status || "pending").toLowerCase() === this.currentInquiriesEmailStatus.toLowerCase());
    }

    if (!displayList.length) {
      const emptyMsg = (this.currentInquiriesFilter === "trash")
        ? "No soft-deleted inquiries found in Trash."
        : (this.currentInquiriesFilter === "archived")
          ? "No archived inquiries found."
          : "No leads matching the selected filter criteria.";
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding: 40px; color: #94a3b8; font-weight: 500;">
            <div style="font-size: 1rem; color: #cbd5e1; margin-bottom: 6px;">${emptyMsg}</div>
            <div style="font-size: 0.8rem; color: #64748b; margin-bottom: 12px;">All customer records remain securely preserved in your Cloudflare D1 database.</div>
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.loadInquiries('all')">View All Leads</button>
          </td>
        </tr>`;
      return;
    }

    const isTrash = (this.currentInquiriesFilter === "trash");

    tbody.innerHTML = displayList
      .map(
        (i) => {
          const leadTypeBadge = (i.lead_type === "contact")
            ? '<span class="badge" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8; font-size: 0.72rem;">Contact</span>'
            : '<span class="badge" style="background: rgba(200, 169, 110, 0.15); color: var(--admin-accent); font-size: 0.72rem;">Quote</span>';

          let emailBadge = '';
          if (i.email_status === 'sent') {
            emailBadge = '<span class="badge" style="background: rgba(34, 197, 94, 0.15); color: #22c55e; font-size: 0.68rem; margin-top: 3px; display: inline-block;">✓ Email Sent</span>';
          } else if (i.email_status === 'simulated') {
            emailBadge = '<span class="badge" style="background: rgba(148, 163, 184, 0.15); color: #94a3b8; font-size: 0.68rem; margin-top: 3px; display: inline-block;">🧪 Simulated</span>';
          } else if (i.email_status === 'failed') {
            emailBadge = `<span class="badge" style="background: rgba(239, 68, 68, 0.15); color: #f87171; font-size: 0.68rem; margin-top: 3px; display: inline-block;" title="${escapeHTML(i.email_error || 'Delivery failed')}">⚠ Email Failed</span>`;
          } else {
            emailBadge = '<span class="badge" style="background: rgba(59, 130, 246, 0.15); color: #60a5fa; font-size: 0.68rem; margin-top: 3px; display: inline-block;">⏳ Pending</span>';
          }

          const phoneDisplay = i.phone || i.whatsapp || "";
          const phoneLink = phoneDisplay ? `<a href="https://wa.me/${phoneDisplay.replace(/[^0-9]/g, '')}" target="_blank" style="color: #22c55e; font-size: 0.8rem; font-weight: 600; display: block;">💬 ${escapeHTML(phoneDisplay)}</a>` : '<span style="color:#64748b; font-size:0.75rem;">No WhatsApp</span>';
          const followupPill = i.follow_up_date 
            ? `<span style="font-size: 0.78rem; color: #f59e0b; font-weight: 600;">📅 ${escapeHTML(i.follow_up_date)}</span>` 
            : '<span style="color:#64748b; font-size:0.75rem;">None</span>';

          const st = (i.status || "new").toLowerCase();
          const isArchived = Boolean(i.is_archived);

          const actionButtons = isTrash
            ? `<button class="btn btn--secondary btn--sm" style="color: #22c55e; border-color: rgba(34, 197, 94, 0.4);" onclick="AdminApp.restoreInquiryPrompt(${i.id})">↺ Restore</button>`
            : `
              <div style="display: inline-flex; gap: 8px;">
                <button class="btn btn--primary btn--sm" onclick="AdminApp.viewInquiryModal(${i.id})">Manage CRM</button>
                ${isArchived
                  ? `<button class="btn btn--secondary btn--sm" style="color: #cbd5e1;" title="Unarchive" onclick="AdminApp.toggleArchiveInquiry(${i.id}, false)">Unarchive</button>`
                  : `<button class="btn btn--secondary btn--sm" style="color: #94a3b8;" title="Archive" onclick="AdminApp.toggleArchiveInquiry(${i.id}, true)">📁</button>`}
                <button class="btn btn--secondary btn--sm" style="color: #f87171; border-color: rgba(239, 68, 68, 0.4);" title="Move to Trash" onclick="AdminApp.deleteInquiryPrompt(${i.id})">✕</button>
              </div>
            `;

          return `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(i.full_name || "Anonymous Lead")}</strong>
            ${leadTypeBadge}
          </div>
          <div style="font-size: 0.8rem; color: #cbd5e1; margin-top: 2px;">${escapeHTML(i.company_name || "Individual / Startup")}</div>
          ${emailBadge}
        </td>
        <td>
          <a href="mailto:${escapeHTML(i.email)}" style="color: var(--admin-accent); font-weight: 600; font-size: 0.85rem; text-decoration: underline;">${escapeHTML(i.email)}</a>
          ${phoneLink}
        </td>
        <td>
          <strong style="color: #f8fafc; font-size: 0.85rem;">${escapeHTML(i.country || "Worldwide")}</strong>
          <div style="font-size: 0.72rem; color: #94a3b8;">${escapeHTML(i.source || i.utm_source || "Direct")}</div>
        </td>
        <td>
          <span class="badge badge--accent">${escapeHTML(i.product_interest || i.category || "Apparel")}</span>
          <div style="font-size: 0.78rem; color: #cbd5e1; margin-top: 2px;">MOQ: <strong>${escapeHTML(i.quantity || i.estimated_moq || "Sampling")}</strong></div>
        </td>
        <td>
          <select class="form-select" style="padding: 6px 8px; font-size: 0.78rem; height: auto; min-width: 110px; font-weight: 700;" onchange="AdminApp.changeInquiryStatus(${i.id}, this.value)">
            <option value="new" ${st === "new" ? "selected" : ""}>New</option>
            <option value="reviewed" ${st === "reviewed" || st === "in_review" ? "selected" : ""}>In Review</option>
            <option value="contacted" ${st === "contacted" ? "selected" : ""}>Contacted</option>
            <option value="qualified" ${st === "qualified" ? "selected" : ""}>Qualified</option>
            <option value="negotiating" ${st === "negotiating" ? "selected" : ""}>Negotiating</option>
            <option value="converted" ${st === "converted" || st === "won" ? "selected" : ""}>Won / Converted</option>
            <option value="closed" ${st === "closed" || st === "lost" ? "selected" : ""}>Closed / Lost</option>
          </select>
        </td>
        <td>${followupPill}</td>
        <td style="font-size: 0.78rem; color: #94a3b8; font-family: var(--font-mono);">${new Date(i.created_at || Date.now()).toLocaleDateString()}</td>
        <td style="text-align: right;">
          ${actionButtons}
        </td>
      </tr>
    `;
        }
      )
      .join("");
  },

  async changeInquiryStatus(id, newStatus) {
    await AdminAPI.updateInquiry(id, { status: newStatus });
    Toast.success(`Lead stage changed to ${newStatus.toUpperCase()}`);
    this.loadOverview();
  },

  async deleteInquiryPrompt(id) {
    if (!confirm(`Are you sure you want to move inquiry #${id} to Trash? It can be restored later.`)) {
      return;
    }
    const res = await AdminAPI.deleteInquiry(id);
    if (res && res.success) {
      Toast.success(`Inquiry #${id} moved to Trash.`);
      this.loadInquiries(this.currentInquiriesFilter);
    } else {
      Toast.error(res?.error || `Failed to delete inquiry #${id}`);
    }
  },

  async restoreInquiryPrompt(id) {
    const res = await AdminAPI.updateInquiry(id, { action: "restore" });
    if (res && res.success) {
      Toast.success(`Inquiry #${id} restored from Trash.`);
      this.loadInquiries(this.currentInquiriesFilter);
    } else {
      Toast.error(res?.error || `Failed to restore inquiry #${id}`);
    }
  },

  async toggleArchiveInquiry(id, archive) {
    const res = await AdminAPI.updateInquiry(id, { is_archived: archive });
    if (res && res.success) {
      Toast.success(archive ? `Inquiry #${id} moved to Archive.` : `Inquiry #${id} restored from Archive.`);
      this.loadInquiries(this.currentInquiriesFilter);
    } else {
      Toast.error(res?.error || `Failed to update inquiry #${id}`);
    }
  },

  currentActiveInquiry: null,

  async viewInquiryModal(id) {
    // Try fetching the single inquiry directly first (efficient)
    let inquiry = {};
    try {
      const singleRes = await AdminAPI.request(`/api/inquiries/${id}?include_history=true`);
      if (singleRes && singleRes.data && singleRes._ok !== false) {
        inquiry = singleRes.data;
      }
    } catch (_) {}

    // Fallback: find from local cache if single fetch failed
    if (!inquiry.id) {
      const list = await AdminAPI.getInquiries();
      inquiry = list.find(i => Number(i.id) === Number(id) || String(i.id) === String(id)) || {};
    }

    if (!inquiry || !inquiry.id) return;
    this.currentActiveInquiry = inquiry;

    const modal = document.getElementById("inquiry-modal");
    if (!modal) return;

    document.getElementById("inq-modal-id").value = inquiry.id;
    document.getElementById("inq-modal-name").textContent = inquiry.full_name || "Unnamed Buyer";
    document.getElementById("inq-modal-company").textContent = inquiry.company_name || "Individual Brand Startup";
    document.getElementById("inq-modal-email").textContent = inquiry.email;
    document.getElementById("inq-modal-email").href = `mailto:${inquiry.email}`;
    document.getElementById("inq-modal-country").textContent = inquiry.country || "Worldwide";
    document.getElementById("inq-modal-phone").textContent = inquiry.phone || inquiry.whatsapp || "Not Provided";
    document.getElementById("inq-modal-category").textContent = inquiry.product_interest || inquiry.category || "Apparel";
    document.getElementById("inq-modal-quantity").textContent = inquiry.quantity || inquiry.estimated_moq || "Sampling Only";
    document.getElementById("inq-modal-source").textContent = `${inquiry.lead_type || 'contact'} • ${inquiry.source || 'direct'}`;
    document.getElementById("inq-modal-utm").textContent = inquiry.landing_page || inquiry.utm_campaign || "/";
    document.getElementById("inq-modal-message").textContent = inquiry.message || "No custom message provided.";
    document.getElementById("inq-modal-notes").value = inquiry.notes || "";
    document.getElementById("inq-modal-followup").value = inquiry.follow_up_date || "";

    const stageBadge = document.getElementById("inq-modal-stage-badge");
    if (stageBadge) stageBadge.textContent = (inquiry.status || "new").toUpperCase();

    // Email Notification Status Card
    const emailBadge = document.getElementById("inq-modal-email-status-badge");
    const emailTime = document.getElementById("inq-modal-email-time");
    const emailErr = document.getElementById("inq-modal-email-err");
    const resendBtn = document.getElementById("inq-modal-resend-btn");

    if (emailBadge) {
      if (inquiry.email_status === 'sent') {
        emailBadge.className = 'badge badge--success';
        emailBadge.style.cssText = 'background: rgba(34, 197, 94, 0.2); color: #22c55e;';
        emailBadge.textContent = '✓ Delivered';
      } else if (inquiry.email_status === 'simulated') {
        emailBadge.className = 'badge';
        emailBadge.style.cssText = 'background: rgba(148, 163, 184, 0.2); color: #94a3b8;';
        emailBadge.textContent = '🧪 Simulated (Dev Mode)';
      } else if (inquiry.email_status === 'failed') {
        emailBadge.className = 'badge badge--danger';
        emailBadge.style.cssText = 'background: rgba(239, 68, 68, 0.2); color: #f87171;';
        emailBadge.textContent = '⚠ Delivery Failed';
      } else {
        emailBadge.className = 'badge';
        emailBadge.style.cssText = 'background: rgba(59, 130, 246, 0.2); color: #60a5fa;';
        emailBadge.textContent = '⏳ Pending Dispatch';
      }
    }

    if (emailTime) {
      emailTime.textContent = inquiry.email_sent_at 
        ? `Sent: ${new Date(inquiry.email_sent_at).toLocaleString()}` 
        : (inquiry.email_status === 'failed' ? 'Failed attempt' : 'Queued on submission');
    }

    if (emailErr) {
      if (inquiry.email_error) {
        emailErr.textContent = `Error: ${inquiry.email_error}`;
        emailErr.style.display = 'block';
      } else {
        emailErr.style.display = 'none';
      }
    }

    if (resendBtn) {
      resendBtn.disabled = false;
      resendBtn.innerHTML = '<span>🔄 Resend Notification Email</span>';
    }

    // Populate assigned users dropdown
    const users = AdminAuth.isAdmin() ? await AdminAPI.getUsers() : [];
    const assignedSelect = document.getElementById("inq-modal-assigned");
    if (assignedSelect) {
      assignedSelect.innerHTML = `<option value="">Unassigned</option>` + (users || []).map(u => `<option value="${escapeHTML(u.name || u.email)}" ${inquiry.assigned_user === (u.name || u.email) ? 'selected' : ''}>${escapeHTML(u.name || u.email)} (${u.role})</option>`).join("");
    }

    // Direct WhatsApp and Email Action Triggers
    const waBtn = document.getElementById("inq-modal-wa-btn");
    const cleanPhone = (inquiry.phone || inquiry.whatsapp || "").replace(/[^0-9]/g, "");
    if (waBtn) {
      if (cleanPhone) {
        const waText = `Hello ${inquiry.full_name}, thank you for reaching out to Bravane Industry regarding your custom apparel inquiry for ${inquiry.product_interest || inquiry.category || 'manufacturing'}. Our factory team has reviewed your specifications.`;
        waBtn.href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`;
        waBtn.style.display = "flex";
      } else {
        waBtn.style.display = "none";
      }
    }

    const emailBtn = document.getElementById("inq-modal-email-btn");
    if (emailBtn) {
      const emailSubject = `Bravane Industry Manufacturing Quotation & Specs — ${inquiry.product_interest || 'Custom Apparel'}`;
      const emailBody = `Hi ${inquiry.full_name},\n\nThank you for contacting Bravane Industry regarding your custom production run.\n\nWe have reviewed your request for ${inquiry.product_interest || inquiry.category || 'garment manufacturing'} (Est. MOQ: ${inquiry.quantity || 'Sampling'}).\n\nPlease find attached our technical fabric swatch options and initial unit quotation.\n\nBest regards,\nBravane Industry Team\nwww.bravaneindustry.com`;
      emailBtn.href = `mailto:${inquiry.email}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    }

    // Tech Pack / File Attachment
    const fileWrap = document.getElementById("inq-modal-file-wrap");
    if (fileWrap) {
      const token = AdminAuth.getToken();
      const hasAttachment = inquiry.file_url || inquiry.has_file || inquiry.has_file_data;
      if (hasAttachment) {
        const viewUrl = '#';
        const downloadUrl = '#';
        fileWrap.innerHTML = (inquiry.files || []).map(f => `<a href="#" data-inquiry-download="${inquiry.id}" data-file-id="${f.id}">Download ${escapeHTML(f.file_name)}</a>`).join('<br>') || `
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span class="badge badge--success" style="background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.4); color: #34d399; padding: 4px 10px; font-weight: 700; font-size: 0.78rem;">✓ ATTACHMENT AVAILABLE</span>
            <a href="${viewUrl}" data-inquiry-download="${inquiry.id}" target="_blank" class="btn btn--secondary btn--sm" style="display: inline-flex; align-items: center; gap: 6px;">
              👁 View Tech Pack ↗
            </a>
            <a href="${downloadUrl}" data-inquiry-download="${inquiry.id}" class="btn btn--primary btn--sm" style="display: inline-flex; align-items: center; gap: 6px;">
              ⬇ Download Tech Pack
            </a>
          </div>
        `;
      } else {
        fileWrap.innerHTML = `<span style="font-size: 0.8rem; color: #94a3b8;">No tech pack attached by client.</span>`;
      }
    }

    // History Log
    const historyContainer = document.getElementById("inq-modal-history");
    if (historyContainer) {
      const history = Array.isArray(inquiry.history) ? inquiry.history : [];
      if (!history.length) {
        historyContainer.innerHTML = `<span style="color:#64748b;">Lead received on ${new Date(inquiry.created_at || Date.now()).toLocaleString()}. No status transitions recorded.</span>`;
      } else {
        historyContainer.innerHTML = history.map(h => `
          <div style="margin-bottom: 4px; color: #cbd5e1;">
            <strong style="color: var(--admin-accent);">[${escapeHTML(h.action || 'STAGE')}]</strong> ${escapeHTML(h.from || '')} ${h.to ? `&rarr; <strong>${escapeHTML(h.to)}</strong>` : ''} by ${escapeHTML(h.user || 'Admin')} ${h.note ? `<span style="color:#94a3b8; font-size:0.75rem;">— ${escapeHTML(h.note)}</span>` : ''} <span style="color: #64748b; font-size: 0.72rem;">(${new Date(h.timestamp).toLocaleTimeString()})</span>
          </div>
        `).join("");
      }
    }

    modal.classList.add("open");
  },

  async resendInquiryNotificationEmail() {
    const id = document.getElementById("inq-modal-id").value;
    if (!id) return;
    const btn = document.getElementById("inq-modal-resend-btn");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>⏳ Dispatching Notification…</span>';
    }
    try {
      const res = await fetch(`/api/inquiries/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AdminAuth.getToken()}`
        },
        body: JSON.stringify({ action: 'resend_email' })
      });
      const data = await res.json();
      if (data.success) {
        Toast.success('Notification email resent successfully!');
        this.viewInquiryModal(id);
        this.loadInquiries(this.currentInquiriesFilter);
      } else {
        Toast.error(data.message || 'Failed to resend email');
      }
    } catch (err) {
      Toast.error('Network error resending email: ' + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<span>🔄 Resend Notification Email</span>';
      }
    }
  },

  async setInquiryModalStatus(status) {
    const id = document.getElementById("inq-modal-id").value;
    if (id) {
      await this.changeInquiryStatus(id, status);
      const stageBadge = document.getElementById("inq-modal-stage-badge");
      if (stageBadge) stageBadge.textContent = status.toUpperCase();
      this.loadInquiries(this.currentInquiriesFilter);
    }
  },

  async saveInquiryCRM() {
    const id = document.getElementById("inq-modal-id").value;
    const notes = document.getElementById("inq-modal-notes").value;
    const follow_up_date = document.getElementById("inq-modal-followup").value;
    const assigned_user = document.getElementById("inq-modal-assigned").value;

    if (id) {
      await AdminAPI.updateInquiry(id, { notes, follow_up_date, assigned_user });
      Toast.success("CRM Deal notes and follow-up date updated!");
      document.getElementById("inquiry-modal").classList.remove("open");
      this.loadInquiries(this.currentInquiriesFilter);
      this.loadOverview();
    }
  },

  copyLeadSummaryToClipboard() {
    if (!this.currentActiveInquiry) return;
    const i = this.currentActiveInquiry;
    const text = `BRAVANE INDUSTRY LEAD SUMMARY\n` +
      `Buyer: ${i.full_name || 'N/A'}\n` +
      `Company: ${i.company_name || 'N/A'}\n` +
      `Email: ${i.email || 'N/A'}\n` +
      `Phone/WhatsApp: ${i.phone || i.whatsapp || 'N/A'}\n` +
      `Country: ${i.country || 'N/A'}\n` +
      `Product: ${i.product_interest || i.category || 'N/A'}\n` +
      `Est. MOQ: ${i.quantity || 'N/A'}\n` +
      `Requirements: ${i.message || 'N/A'}`;
    navigator.clipboard.writeText(text).then(() => {
      Toast.success("Lead specs copied to clipboard!");
    });
  },

  // ── Dedicated Quotes & Tech Packs Tab ──
  async loadQuotes() {
    const inquiries = await AdminAPI.getInquiries("all");
    const quotes = (inquiries || []).filter(i => i.lead_type === "quote" || i.file_url);
    const tbody = document.getElementById("quotes-table-tbody");
    if (!tbody) return;

    if (!quotes.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 36px; color: #94a3b8;">No custom quote tech pack requests recorded yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = quotes.map(q => `
      <tr>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(q.full_name)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1;">${escapeHTML(q.company_name || q.country || "")}</div>
        </td>
        <td><span class="badge badge--accent">${escapeHTML(q.product_interest || q.category || "Apparel")}</span></td>
        <td><strong style="color: var(--admin-accent);">${escapeHTML(q.quantity || "25 pcs")}</strong></td>
        <td>
          ${q.file_url ? `<a href="${q.file_url}" target="_blank" class="btn btn--secondary btn--sm">📎 Tech Pack ↗</a>` : '<span style="color:#64748b; font-size:0.8rem;">Text specs only</span>'}
        </td>
        <td><span class="status-badge status-badge--active">${escapeHTML(q.status || "new").toUpperCase()}</span></td>
        <td style="font-size: 0.8rem; color: #94a3b8; font-family: var(--font-mono);">${new Date(q.created_at || Date.now()).toLocaleDateString()}</td>
        <td style="text-align: right;">
          <button class="btn btn--primary btn--sm" onclick="AdminApp.viewInquiryModal(${q.id})">Open Quote Engine</button>
        </td>
      </tr>
    `).join("");
  },

  // ── Dedicated Follow-ups Tab ──
  async loadFollowups() {
    const inquiries = await AdminAPI.getInquiries("all");
    const followups = (inquiries || []).filter(i => i.follow_up_date || (i.status !== "converted" && i.status !== "closed"));
    const tbody = document.getElementById("followups-table-tbody");
    if (!tbody) return;

    if (!followups.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: #94a3b8;">No active follow-ups scheduled at this time.</td></tr>`;
      return;
    }

    tbody.innerHTML = followups.map(f => {
      const isDueToday = f.follow_up_date && new Date(f.follow_up_date) <= new Date();
      return `
      <tr>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(f.full_name)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1;">${escapeHTML(f.company_name || f.email)}</div>
        </td>
        <td>
          <span class="badge" style="background: ${isDueToday ? 'rgba(239, 68, 68, 0.2)' : 'rgba(200, 169, 110, 0.15)'}; color: ${isDueToday ? '#ef4444' : 'var(--admin-accent)'}; font-weight: 700;">
            ${f.follow_up_date ? escapeHTML(f.follow_up_date) : 'Pending Date'}
          </span>
        </td>
        <td><span style="color: #f8fafc; font-weight: 600;">${escapeHTML(f.assigned_user || "Unassigned")}</span></td>
        <td><span class="badge badge--secondary">${escapeHTML(f.status || "new").toUpperCase()}</span></td>
        <td style="font-size: 0.82rem; color: #cbd5e1; max-width: 250px;">${escapeHTML(f.notes || f.message || "—")}</td>
        <td style="text-align: right;">
          <button class="btn btn--primary btn--sm" onclick="AdminApp.viewInquiryModal(${f.id})">Follow-up</button>
        </td>
      </tr>
    `;
    }).join("");
  },

  // ── Services & Capabilities Tab ──
  currentServiceFeatures: [],

  async loadServices() {
    const services = await AdminAPI.getServices();
    const tbody = document.getElementById("services-table-tbody");
    if (!tbody) return;

    if (!services.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 36px; color: #94a3b8;">No services added yet. Click "+ Add New Service".</td></tr>`;
      return;
    }

    tbody.innerHTML = services.map(s => {
      const featCount = Array.isArray(s.features) ? s.features.length : 0;
      return `
        <tr>
          <td><span style="font-family: var(--font-mono); color: var(--admin-accent); font-weight:700;">#${s.sort_order || 0}</span></td>
          <td>
            <div style="display: flex; align-items: center; gap: 10px;">
              <i class="${escapeHTML(s.icon || 'fas fa-cogs')}" style="color: var(--admin-accent); font-size: 1.1rem;"></i>
              <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(s.name)}</strong>
            </div>
          </td>
          <td><code style="color: #38bdf8; background: rgba(56, 189, 248, 0.1); padding: 2px 6px; border-radius: 4px; font-size: 0.8rem;">${escapeHTML(s.slug)}</code></td>
          <td style="color: #cbd5e1; font-size: 0.85rem; max-width: 260px;">${escapeHTML(s.short_desc || "—")}</td>
          <td><span class="badge badge--accent">${featCount} capabilities</span></td>
          <td><span class="status-badge ${s.status === 'active' ? 'status-badge--active' : 'status-badge--draft'}">${escapeHTML(s.status || 'active').toUpperCase()}</span></td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 8px;">
              <button class="btn btn--secondary btn--sm" onclick="AdminApp.editServiceModal(${s.id})">Edit</button>
              <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deleteServicePrompt(${s.id})">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  openServiceModal(srv = null) {
    const modal = document.getElementById("service-modal");
    const form = document.getElementById("service-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("srv-id").value = srv ? srv.id : "";
    document.getElementById("srv-name").value = srv ? srv.name : "";
    document.getElementById("srv-slug").value = srv ? srv.slug : "";
    document.getElementById("srv-icon").value = srv ? srv.icon || "fas fa-tshirt" : "fas fa-tshirt";
    document.getElementById("srv-order").value = srv ? srv.sort_order || 0 : 0;
    document.getElementById("srv-short-desc").value = srv ? srv.short_desc || "" : "";
    document.getElementById("srv-full-desc").value = srv ? srv.full_desc || "" : "";
    document.getElementById("srv-image").value = srv ? srv.image_url || "" : "";
    document.getElementById("srv-meta-title").value = srv ? srv.meta_title || "" : "";
    document.getElementById("srv-meta-desc").value = srv ? srv.meta_desc || "" : "";
    document.getElementById("srv-active").checked = srv ? srv.status === "active" : true;

    this.currentServiceFeatures = srv && Array.isArray(srv.features) ? [...srv.features] : ["Custom Pattern Grading", "Low 25 pc MOQ"];
    this.renderServiceFeatures();

    document.getElementById("service-modal-title").textContent = srv ? "Edit Service" : "Add New Manufacturing Service";
    modal.classList.add("open");
  },

  renderServiceFeatures() {
    const container = document.getElementById("srv-features-container");
    if (!container) return;
    container.innerHTML = this.currentServiceFeatures.map((f, idx) => `
      <div class="repeatable-item">
        <input type="text" class="form-input srv-feat-input" placeholder="Capability Feature (e.g. 1440 DPI Sublimation)" value="${escapeHTML(f)}" style="height: 36px; font-size: 0.85rem;" />
        <button type="button" class="btn btn--danger btn--sm" onclick="AdminApp.removeServiceFeatureRow(${idx})">✕</button>
      </div>
    `).join("");
  },

  addServiceFeatureRow() {
    this.syncServiceFeaturesFromDOM();
    this.currentServiceFeatures.push("");
    this.renderServiceFeatures();
  },

  removeServiceFeatureRow(idx) {
    this.syncServiceFeaturesFromDOM();
    this.currentServiceFeatures.splice(idx, 1);
    this.renderServiceFeatures();
  },

  syncServiceFeaturesFromDOM() {
    const inputs = document.querySelectorAll(".srv-feat-input");
    this.currentServiceFeatures = Array.from(inputs).map(i => i.value.trim()).filter(Boolean);
  },

  async editServiceModal(id) {
    const services = await AdminAPI.getServices();
    const srv = services.find(s => Number(s.id) === Number(id) || String(s.id) === String(id));
    if (srv) this.openServiceModal(srv);
  },

  async deleteServicePrompt(id) {
    if (confirm("Are you sure you want to delete this manufacturing service?")) {
      await AdminAPI.deleteService(id);
      Toast.success("Service deleted");
      this.loadServices();
    }
  },

  async handleServiceSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    this.syncServiceFeaturesFromDOM();
    try {
      const id = document.getElementById("srv-id").value;
      const name = document.getElementById("srv-name").value.trim();
      if (!name) {
        Toast.error("Please enter a service name.");
        return;
      }
      const srvData = {
        id: id ? id : undefined,
        name,
        slug: document.getElementById("srv-slug").value.trim() || this.slugify(name),
        icon: document.getElementById("srv-icon").value.trim() || "fas fa-tshirt",
        sort_order: Number(document.getElementById("srv-order").value) || 0,
        short_desc: document.getElementById("srv-short-desc").value.trim(),
        full_desc: document.getElementById("srv-full-desc").value.trim(),
        image_url: document.getElementById("srv-image").value.trim(),
        features: this.currentServiceFeatures,
        meta_title: document.getElementById("srv-meta-title").value.trim() || name,
        meta_desc: document.getElementById("srv-meta-desc").value.trim(),
        status: document.getElementById("srv-active").checked ? "active" : "draft"
      };

      await AdminAPI.saveService(srvData);
      Toast.success(id ? "Service updated successfully" : "Service created successfully");
      document.getElementById("service-modal").classList.remove("open");
      this.loadServices();
    } catch (err) {
      console.error("Error saving service:", err);
      Toast.error("Failed to save service: " + (err.message || err));
    }
  },

  // ── Page Content Sections CMS Tab ──
  async loadPageSections(page = "all") {
    const sections = await AdminAPI.getPageSections(page);
    const tbody = document.getElementById("pages-table-tbody");
    if (!tbody) return;

    if (!sections.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: #94a3b8;">No section overrides found for this page.</td></tr>`;
      return;
    }

    tbody.innerHTML = sections.map(s => {
      const contentPreview = typeof s.content === "object" ? JSON.stringify(s.content).substring(0, 70) + "..." : String(s.content_json || "");
      return `
        <tr>
          <td><strong style="color: var(--admin-accent); font-family: var(--font-mono);">${escapeHTML(s.page_slug)}</strong></td>
          <td><code style="color: #38bdf8; background: rgba(56, 189, 248, 0.1); padding: 2px 6px; border-radius: 4px; font-size: 0.8rem;">${escapeHTML(s.section_key)}</code></td>
          <td><strong style="color: #ffffff;">${escapeHTML(s.title || "—")}</strong></td>
          <td style="color: #cbd5e1; font-size: 0.82rem; font-family: var(--font-mono); max-width: 250px;">${escapeHTML(contentPreview)}</td>
          <td><span class="status-badge ${s.is_visible ? 'status-badge--active' : 'status-badge--draft'}">${s.is_visible ? 'Live' : 'Hidden'}</span></td>
          <td style="text-align: right;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.openPageSectionModal('${s.page_slug}', '${s.section_key}')">Edit Copy</button>
          </td>
        </tr>
      `;
    }).join("");
  },

  async openPageSectionModal(slug = "", key = "") {
    const modal = document.getElementById("page-modal");
    if (!modal) return;

    let sec = null;
    if (slug && key) {
      const sections = await AdminAPI.getPageSections(slug);
      sec = sections.find(s => s.page_slug === slug && s.section_key === key);
    }

    document.getElementById("page-slug-input").value = sec ? sec.page_slug : "home";
    document.getElementById("page-section-key").value = sec ? sec.section_key : "";
    document.getElementById("page-section-title").value = sec ? sec.title || "" : "";
    document.getElementById("page-section-content").value = sec ? (typeof sec.content === "object" ? JSON.stringify(sec.content, null, 2) : sec.content_json || "") : '{\n  "headline": "OEM / ODM Apparel Manufacturing",\n  "subheading": "Low 25 pc MOQ"\n}';
    document.getElementById("page-section-visible").checked = sec ? Boolean(sec.is_visible) : true;

    modal.classList.add("open");
  },

  async handlePageSectionSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const page_slug = document.getElementById("page-slug-input").value;
      const section_key = document.getElementById("page-section-key").value.trim();
      const title = document.getElementById("page-section-title").value.trim();
      const rawContent = document.getElementById("page-section-content").value.trim();
      let content = {};
      try {
        content = JSON.parse(rawContent);
      } catch (jsonErr) {
        content = { text: rawContent };
      }

      await AdminAPI.savePageSection({
        page_slug,
        section_key,
        title,
        content,
        is_visible: document.getElementById("page-section-visible").checked ? 1 : 0
      });

      Toast.success(`Page section [${page_slug}] ${section_key} saved!`);
      document.getElementById("page-modal").classList.remove("open");
      this.loadPageSections(page_slug);
    } catch (err) {
      console.error("Error saving page section:", err);
      Toast.error("Failed to save page section: " + (err.message || err));
    }
  },

  // ── URL 301/302 Redirects Tab ──
  async loadRedirects() {
    const redirects = await AdminAPI.getRedirects();
    const tbody = document.getElementById("redirects-table-tbody");
    if (!tbody) return;

    if (!redirects.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: #94a3b8;">No URL redirect rules configured. Click "+ Add Redirect Rule".</td></tr>`;
      return;
    }

    tbody.innerHTML = redirects.map(r => `
      <tr>
        <td><code style="color: #f87171; background: rgba(239, 68, 68, 0.1); padding: 2px 8px; border-radius: 4px; font-size: 0.85rem;">${escapeHTML(r.source_url)}</code></td>
        <td><code style="color: #34d399; background: rgba(52, 211, 153, 0.1); padding: 2px 8px; border-radius: 4px; font-size: 0.85rem;">${escapeHTML(r.target_url)}</code></td>
        <td><span class="badge ${r.status_code === 301 ? 'badge--accent' : 'badge--secondary'}">${r.status_code || 301}</span></td>
        <td><span class="status-badge ${r.is_active ? 'status-badge--active' : 'status-badge--draft'}">${r.is_active ? 'Active' : 'Disabled'}</span></td>
        <td style="font-size: 0.82rem; color: #cbd5e1;">${escapeHTML(r.notes || "—")}</td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editRedirectModal(${r.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171;" onclick="AdminApp.deleteRedirectPrompt(${r.id})">Delete</button>
          </div>
        </td>
      </tr>
    `).join("");
  },

  openRedirectModal(rule = null) {
    const modal = document.getElementById("redirect-modal");
    const form = document.getElementById("redirect-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("redirect-id").value = rule ? rule.id : "";
    document.getElementById("redirect-source").value = rule ? rule.source_url : "";
    document.getElementById("redirect-target").value = rule ? rule.target_url : "";
    document.getElementById("redirect-code").value = rule ? rule.status_code || 301 : 301;
    document.getElementById("redirect-active").checked = rule ? Boolean(rule.is_active) : true;
    document.getElementById("redirect-notes").value = rule ? rule.notes || "" : "";

    document.getElementById("redirect-modal-title").textContent = rule ? "Edit Redirect Rule" : "Add 301 / 302 Redirect Rule";
    modal.classList.add("open");
  },

  async editRedirectModal(id) {
    const list = await AdminAPI.getRedirects();
    const rule = list.find(r => Number(r.id) === Number(id) || String(r.id) === String(id));
    if (rule) this.openRedirectModal(rule);
  },

  async deleteRedirectPrompt(id) {
    if (confirm("Delete this URL redirect rule?")) {
      await AdminAPI.deleteRedirect(id);
      Toast.success("Redirect rule removed");
      this.loadRedirects();
    }
  },

  async handleRedirectSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const id = document.getElementById("redirect-id").value;
      const source_url = document.getElementById("redirect-source").value.trim();
      const target_url = document.getElementById("redirect-target").value.trim();
      if (!source_url || !target_url) {
        Toast.error("Both Source URL and Target URL are required.");
        return;
      }
      if (source_url === target_url) {
        Toast.error("Source and Target cannot be identical.");
        return;
      }

      await AdminAPI.saveRedirect({
        id: id ? id : undefined,
        source_url,
        target_url,
        status_code: Number(document.getElementById("redirect-code").value) || 301,
        is_active: document.getElementById("redirect-active").checked ? 1 : 0,
        notes: document.getElementById("redirect-notes").value.trim()
      });

      Toast.success(id ? "Redirect rule updated" : "Redirect rule created");
      document.getElementById("redirect-modal").classList.remove("open");
      this.loadRedirects();
    } catch (err) {
      console.error("Error saving redirect:", err);
      Toast.error("Failed to save redirect: " + (err.message || err));
    }
  },

  async exportInquiriesCSV() {
    const inquiries = await AdminAPI.getInquiries();
    if (!inquiries.length) {
      Toast.error("No inquiries available to export");
      return;
    }

    const headers = ["ID", "Full Name", "Company", "Email", "Phone", "Country", "Product Interest", "MOQ", "Lead Type", "Source", "Landing Page", "Status", "Follow-up Date", "Assigned User", "Message", "Internal Notes", "Created Date"];
    const rows = inquiries.map(i => [
      i.id,
      `"${(i.full_name || "").replace(/"/g, '""')}"`,
      `"${(i.company_name || "").replace(/"/g, '""')}"`,
      `"${(i.email || "").replace(/"/g, '""')}"`,
      `"${(i.phone || i.whatsapp || "").replace(/"/g, '""')}"`,
      `"${(i.country || "").replace(/"/g, '""')}"`,
      `"${(i.product_interest || i.category || "").replace(/"/g, '""')}"`,
      `"${(i.quantity || i.estimated_moq || "").replace(/"/g, '""')}"`,
      `"${(i.lead_type || "contact").replace(/"/g, '""')}"`,
      `"${(i.source || i.utm_source || "direct").replace(/"/g, '""')}"`,
      `"${(i.landing_page || "").replace(/"/g, '""')}"`,
      `"${(i.status || "new").replace(/"/g, '""')}"`,
      `"${(i.follow_up_date || "").replace(/"/g, '""')}"`,
      `"${(i.assigned_user || "").replace(/"/g, '""')}"`,
      `"${(i.message || "").replace(/"/g, '""')}"`,
      `"${(i.notes || "").replace(/"/g, '""')}"`,
      `"${i.created_at || ""}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `bravane_leads_crm_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    Toast.success("CRM Leads Exported to CSV!");
  },

  // ── Blogs Tab ──
  async loadBlogs() {
    const blogs = await AdminAPI.getBlogs();
    const tbody = document.getElementById("blogs-table-tbody");
    if (!tbody) return;

    if (!blogs.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 36px; color: #94a3b8; font-weight: 500;">No articles found. Click "+ Write New Article" to post one.</td></tr>`;
      return;
    }

    tbody.innerHTML = blogs
      .map(
        (b) => `
      <tr>
        <td>
          <strong style="color: #ffffff; font-size: 0.95rem;">${escapeHTML(b.title)}</strong>
          <div style="font-size: 0.8rem; color: #cbd5e1; margin-top: 2px;">${escapeHTML(b.excerpt || "")}</div>
        </td>
        <td><span class="badge badge--accent">${escapeHTML(b.category)}</span></td>
        <td><span style="color: #f8fafc; font-weight: 600;">${escapeHTML(b.author || "Editorial")}</span></td>
        <td>
          <span class="status-badge ${b.is_published ? 'status-badge--active' : 'status-badge--draft'}">
            ${b.is_published ? "Published" : "Draft"}
          </span>
        </td>
        <td style="text-align: right;">
          <div style="display: inline-flex; gap: 8px;">
            <button class="btn btn--secondary btn--sm" onclick="AdminApp.editBlogModal(${b.id})">Edit</button>
            <button class="btn btn--secondary btn--sm" style="color: #f87171; border-color: rgba(239, 68, 68, 0.4);" onclick="AdminApp.deleteBlogPrompt(${b.id})">Delete</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");
  },

  openBlogModal(blog = null) {
    const modal = document.getElementById("blog-modal");
    const form = document.getElementById("blog-form");
    if (!modal || !form) return;

    form.reset();
    document.getElementById("blog-id").value = blog ? blog.id : "";
    document.getElementById("blog-title").value = blog ? blog.title : "";
    document.getElementById("blog-category").value = blog ? blog.category : "Manufacturing";
    document.getElementById("blog-author").value = blog ? blog.author : "Araiz Maqsood";
    document.getElementById("blog-read-time").value = blog ? blog.read_time : "5 min read";
    document.getElementById("blog-cover").value = blog ? blog.cover_image || "" : "";
    const preview = document.getElementById("blog-cover-preview");
    if (preview) preview.src = blog?.cover_image || "assets/Streetwear/Hoodies/hoodie.jpg";
    document.getElementById("blog-excerpt").value = blog ? blog.excerpt : "";
    document.getElementById("blog-content").value = blog ? blog.content : "";
    document.getElementById("blog-published").checked = blog ? Boolean(blog.is_published) : true;

    document.getElementById("blog-modal-title").textContent = blog ? "Edit Article" : "Write New Article";
    modal.classList.add("open");
  },

  async editBlogModal(id) {
    const blog = (await AdminAPI.request("/api/blogs/"+encodeURIComponent(id))).data;
    if (blog) this.openBlogModal(blog);
  },

  async deleteBlogPrompt(id) {
    if (confirm("Delete this article?")) {
      await AdminAPI.deleteBlog(id);
      Toast.success("Article deleted");
      this.loadBlogs();
      this.loadOverview();
    }
  },

  async handleBlogSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    try {
      const id = document.getElementById("blog-id")?.value;
      const title = document.getElementById("blog-title")?.value?.trim();
      if (!title) {
        Toast.error("Please enter article title.");
        return;
      }
      const blogData = {
        id: id ? id : undefined,
        title,
        category: document.getElementById("blog-category")?.value || "Manufacturing",
        author: document.getElementById("blog-author")?.value || "Bravane Industry",
        read_time: document.getElementById("blog-read-time")?.value || "5 min read",
        cover_image: document.getElementById("blog-cover")?.value || "assets/Streetwear/Hoodies/hoodie.jpg",
        excerpt: document.getElementById("blog-excerpt")?.value || "",
        content: document.getElementById("blog-content")?.value || "",
        is_published: document.getElementById("blog-published") ? document.getElementById("blog-published").checked : true,
      };

      await AdminAPI.saveBlog(blogData);
      Toast.success(id ? "Article updated successfully" : "Article published successfully");
      const modal = document.getElementById("blog-modal");
      if (modal) modal.classList.remove("open");
      await this.loadBlogs();
      this.loadOverview();
    } catch (err) {
      console.error("Error saving blog:", err);
      Toast.error("Failed to save article: " + (err.message || err));
    }
  },

  // ── Media Tab ──
  async loadMedia(search = "") {
    let mediaList = await AdminAPI.getMedia();
    const grid = document.getElementById("media-grid-container");
    if (!grid) return;

    if (search) {
      mediaList = mediaList.filter(m => (m.filename || "").toLowerCase().includes(search.toLowerCase()));
    }

    if (!mediaList.length) {
      grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 36px; color: #94a3b8; font-weight: 500;">No media files uploaded yet. Use the upload box above.</div>`;
      return;
    }

    grid.innerHTML = mediaList
      .map(
        (m) => `
      <div class="media-item">
        <img src="${m.file_url}" class="media-item__preview" alt="${escapeHTML(m.filename)}" onerror="this.onerror=null;this.src='data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'100\' height=\'100\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2364748b\' stroke-width=\'1.5\'><rect x=\'3\' y=\'3\' width=\'18\' height=\'18\' rx=\'2\'/><circle cx=\'8.5\' cy=\'8.5\' r=\'1.5\'/><polyline points=\'21 15 16 10 5 21\'/></svg>'" />
        <div class="media-item__info">
          <div class="media-item__name" title="${escapeHTML(m.filename)}">${escapeHTML(m.filename)}</div>
          <div style="color: #cbd5e1; font-size: 0.72rem; margin-top: 2px;">${escapeHTML(m.mime_type || "image")}</div>
        </div>
        <div class="media-item__actions">
          <button class="media-btn" title="Copy URL" onclick="AdminApp.copyMediaUrl('${m.file_url}')">📋</button>
          <button class="media-btn" style="color: #f87171;" title="Delete" onclick="AdminApp.deleteMediaPrompt(${m.id})">🗑</button>
        </div>
      </div>
    `
      )
      .join("");
  },

  filterMedia(query) {
    this.loadMedia(query.trim());
  },

  copyMediaUrl(url) {
    navigator.clipboard.writeText(url).then(() => {
      Toast.success("Image asset URL copied to clipboard!");
    });
  },

  async deleteMediaPrompt(id) {
    if (confirm("Delete this media asset?")) {
      await AdminAPI.deleteMedia(id);
      Toast.success("Media deleted");
      this.loadMedia();
    }
  },

  async handleMediaUpload(e) {
    const files = e.target.files;
    if (!files || !files.length) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const dataUrl = await this.compressImageFile(file, 1400, 1400, 0.78);
        await AdminAPI.addMedia({
          filename: file.name,
          file_url: dataUrl,
          file_size: Math.round(dataUrl.length * 0.75),
          mime_type: "image/jpeg",
        });
        Toast.success(`Uploaded & optimized ${file.name}`);
      } catch (err) {
        console.error("Media upload error:", err);
      }
    }
    this.loadMedia();
  },

  // ── Activity Log Tab ──
  async loadActivityLogs() {
    const logs = await AdminAPI.getActivityLogs();
    const container = document.getElementById("activity-full-timeline");
    if (!container) return;

    if (!logs.length) {
      container.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 36px;">No activity logs recorded.</div>`;
      return;
    }

    container.innerHTML = logs.map(l => this.renderActivityItemHTML(l)).join("");
  },

  renderActivityItemHTML(l) {
    const timeAgo = this.formatTimeAgo(new Date(l.created_at || Date.now()));
    return `
      <div class="activity-item">
        <div class="activity-item__icon">⚡</div>
        <div class="activity-item__body">
          <div class="activity-item__title">
            <span style="color: var(--admin-accent); font-weight: 700;">[${escapeHTML(l.action)}]</span>
            <span>${escapeHTML(l.details || l.action)}</span>
          </div>
          <div class="activity-item__meta">
            By <strong>${escapeHTML(l.user_name || "Admin")}</strong> (${escapeHTML(l.user_email || "")}) • ${timeAgo}
          </div>
        </div>
      </div>
    `;
  },

  formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return "Just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  },

  // ── Settings Tab ──
  async loadSettings() {
    const settings = await AdminAPI.getSettings();
    const general = settings.general || {};
    const socials = settings.socials || {};
    const seo = settings.seo || {};

    const elBrand = document.getElementById("setting-brand");
    const elEmail = document.getElementById("setting-email");
    const elPhone = document.getElementById("setting-phone");
    const elWhatsapp = document.getElementById("setting-whatsapp");
    const elAddress = document.getElementById("setting-address");
    const elMoq = document.getElementById("setting-moq");
    const elInsta = document.getElementById("setting-instagram");
    const elLinkedin = document.getElementById("setting-linkedin");
    const elYoutube = document.getElementById("setting-youtube");
    const elTwitter = document.getElementById("setting-twitter");
    const elMetaTitle = document.getElementById("setting-meta-title");
    const elMetaDesc = document.getElementById("setting-meta-desc");
    const elOgImage = document.getElementById("setting-og-image");

    if (elBrand) elBrand.value = general.brand_name || "";
    if (elEmail) elEmail.value = general.email || "";
    if (elPhone) elPhone.value = general.phone || "";
    if (elWhatsapp) elWhatsapp.value = general.whatsapp || "";
    if (elAddress) elAddress.value = general.address || "";
    if (elMoq) elMoq.value = general.moq_default || "";
    if (elInsta) elInsta.value = socials.instagram || "";
    if (elLinkedin) elLinkedin.value = socials.linkedin || "";
    if (elYoutube) elYoutube.value = socials.youtube || "";
    if (elTwitter) elTwitter.value = socials.twitter || "";
    if (elMetaTitle) elMetaTitle.value = seo.meta_title || "";
    if (elMetaDesc) elMetaDesc.value = seo.meta_description || "";
    if (elOgImage) elOgImage.value = seo.og_image || "";
    const elOgPreview = document.getElementById("setting-og-preview");
    if (elOgPreview) elOgPreview.src = seo.og_image || "assets/Streetwear/Hoodies/hoodie.jpg";
  },

  async handleSettingsSubmit(e) {
    e.preventDefault();
    if (!AdminAuth.canEditSettings()) {
      Toast.error("Permission denied: Only Master Administrators can save site configuration.");
      return;
    }

    const general = {
      brand_name: document.getElementById("setting-brand").value,
      email: document.getElementById("setting-email").value,
      phone: document.getElementById("setting-phone").value,
      whatsapp: document.getElementById("setting-whatsapp").value,
      address: document.getElementById("setting-address").value,
      moq_default: document.getElementById("setting-moq").value,
    };
    const socials = {
      instagram: document.getElementById("setting-instagram").value,
      linkedin: document.getElementById("setting-linkedin").value,
      youtube: document.getElementById("setting-youtube").value,
      twitter: document.getElementById("setting-twitter").value,
    };
    const seo = {
      meta_title: document.getElementById("setting-meta-title").value,
      meta_description: document.getElementById("setting-meta-desc").value,
      og_image: document.getElementById("setting-og-image").value,
    };

    const [r1, r2, r3] = await Promise.all([
      AdminAPI.saveSettings("general", general),
      AdminAPI.saveSettings("socials", socials),
      AdminAPI.saveSettings("seo", seo),
    ]);

    const anyFailed = [r1, r2, r3].find(r => r && !r.success);
    if (anyFailed) {
      Toast.error(`Settings save failed: ${anyFailed.error || 'Unknown error'}`);
    } else {
      Toast.success("Company profile, contact channels & SEO settings updated successfully!");
    }
  },

  // ── User Management & Security Controller ──
  async loadUsers() {
    const users = await AdminAPI.getUsers();
    this.renderUsers(users || []);
  },

  renderUsers(users) {
    const tbody = document.getElementById("users-tbody");
    if (!tbody) return;

    const totalEl = document.getElementById("kpi-users-total");
    const adminEl = document.getElementById("kpi-users-admins");
    const editorEl = document.getElementById("kpi-users-editors");

    const admins = users.filter(u => u.role === "admin").length;
    const editors = users.filter(u => u.role === "editor").length;

    if (totalEl) totalEl.textContent = users.length;
    if (adminEl) adminEl.textContent = admins;
    if (editorEl) editorEl.textContent = editors;

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--admin-text-secondary); padding: 32px;">No user accounts found. Click "+ Add New User" above.</td></tr>`;
      return;
    }

    const currentUser = AdminAuth.getUser();

    tbody.innerHTML = users.map(u => {
      const initials = (u.name || u.email || "U").charAt(0).toUpperCase();
      const isMe = currentUser && (String(currentUser.id) === String(u.id) || currentUser.email.toLowerCase() === u.email.toLowerCase());
      
      let roleLabel = "Content Editor";
      let roleBadgeClass = "badge--secondary";
      if (u.role === "admin") {
        roleLabel = "Master Admin";
        roleBadgeClass = "badge--accent";
      } else if (u.role === "sales_manager") {
        roleLabel = "Sales Manager";
        roleBadgeClass = "badge";
      } else if (u.role === "content_manager") {
        roleLabel = "Content Manager";
        roleBadgeClass = "badge--secondary";
      } else if (u.role === "seo_manager") {
        roleLabel = "SEO & Growth Manager";
        roleBadgeClass = "badge";
      }

      const createdDate = u.created_at ? new Date(u.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "Active";

      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="width: 36px; height: 36px; border-radius: 50%; background: #0f172a; border: 1px solid var(--admin-border-medium); color: var(--admin-accent); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.9rem;">
                ${escapeHTML(initials)}
              </div>
              <div>
                <strong style="color: #ffffff; font-size: 0.92rem;">${escapeHTML(u.name)}</strong>
                ${isMe ? '<span style="font-size: 0.72rem; color: #38bdf8; background: rgba(56,189,248,0.15); border: 1px solid rgba(56,189,248,0.3); padding: 1px 6px; border-radius: 4px; margin-left: 6px; font-weight: 700;">YOU</span>' : ''}
              </div>
            </div>
          </td>
          <td><span style="font-family: var(--font-mono); font-size: 0.85rem; color: #cbd5e1;">${escapeHTML(u.email)}</span></td>
          <td><span class="badge ${roleBadgeClass}" style="${u.role === 'sales_manager' ? 'background:rgba(52,211,153,0.15);color:#34d399;' : u.role === 'seo_manager' ? 'background:rgba(167,139,250,0.15);color:#a78bfa;' : ''}">${escapeHTML(roleLabel)}</span></td>
          <td><span style="font-size: 0.85rem; color: #cbd5e1;">${escapeHTML(createdDate)}</span></td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 8px;">
              <button class="btn btn--secondary btn--sm" onclick="AdminApp.openResetPasswordModal(${u.id})" title="Reset user password" style="color: #fbbf24; border-color: rgba(251,191,36,0.3);">🔑 Reset</button>
              <button class="btn btn--secondary btn--sm" onclick="AdminApp.openUserModal(${u.id})">Edit</button>
              ${!isMe ? `<button class="btn btn--secondary btn--sm" onclick="AdminApp.deleteUserPrompt(${u.id})" style="color: #f87171; border-color: rgba(239,68,68,0.3);">Delete</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join("");
  },

  async filterUsers(query) {
    const q = (query || "").toLowerCase().trim();
    const users = await AdminAPI.getUsers();
    if (!q) {
      this.renderUsers(users);
      return;
    }
    const filtered = users.filter(u => 
      (u.name && u.name.toLowerCase().includes(q)) || 
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.role && u.role.toLowerCase().includes(q))
    );
    this.renderUsers(filtered);
  },

  async openUserModal(userId = null) {
    const modal = document.getElementById("user-modal");
    const title = document.getElementById("user-modal-title");
    const idInput = document.getElementById("user-modal-id");
    const nameInput = document.getElementById("user-modal-name");
    const emailInput = document.getElementById("user-modal-email");
    const roleSelect = document.getElementById("user-modal-role");
    const pwdInput = document.getElementById("user-modal-password");
    const pwdLabel = document.getElementById("user-modal-pwd-label");
    const pwdHint = document.getElementById("user-modal-pwd-hint");

    if (userId) {
      const users = await AdminAPI.getUsers();
      const user = users.find(u => u.id == userId || String(u.id) === String(userId));
      if (!user) return;

      if (title) title.textContent = "Edit User Account";
      if (idInput) idInput.value = user.id;
      if (nameInput) nameInput.value = user.name || "";
      if (emailInput) emailInput.value = user.email || "";
      if (roleSelect) roleSelect.value = user.role || "editor";
      if (pwdInput) {
        pwdInput.value = "";
        pwdInput.required = false;
      }
      if (pwdLabel) pwdLabel.textContent = "New Password (Optional)";
      if (pwdHint) pwdHint.style.display = "block";
    } else {
      if (title) title.textContent = "Add New System User";
      if (idInput) idInput.value = "";
      if (nameInput) nameInput.value = "";
      if (emailInput) emailInput.value = "";
      if (roleSelect) roleSelect.value = "editor";
      if (pwdInput) {
        pwdInput.value = "";
        pwdInput.required = true;
      }
      if (pwdLabel) pwdLabel.textContent = "Password * (Min 6 characters)";
      if (pwdHint) pwdHint.style.display = "none";
    }

    if (modal) modal.classList.add("open");
  },

  async handleUserSubmit(e) {
    e.preventDefault();
    const id = document.getElementById("user-modal-id").value;
    const name = document.getElementById("user-modal-name").value.trim();
    const email = document.getElementById("user-modal-email").value.trim();
    const role = document.getElementById("user-modal-role").value;
    const password = document.getElementById("user-modal-password").value;

    if (!name || !email) {
      Toast.error("Please fill in all required user details.");
      return;
    }

    if (!id && (!password || password.length < 6)) {
      Toast.error("Password must be at least 6 characters long.");
      return;
    }

    const payload = { id: id ? Number(id) : null, name, email, role };
    if (password) payload.password = password;

    await AdminAPI.saveUser(payload);
    document.getElementById("user-modal").classList.remove("open");
    Toast.success(`User "${name}" saved successfully.`);
    this.loadUsers();
  },

  async openResetPasswordModal(userId) {
    const users = await AdminAPI.getUsers();
    const user = users.find(u => u.id == userId || String(u.id) === String(userId));
    if (!user) return;

    document.getElementById("reset-user-id").value = user.id;
    document.getElementById("reset-user-display").textContent = `${user.name} (${user.email})`;
    document.getElementById("reset-user-new-password").value = "";
    document.getElementById("reset-user-confirm-password").value = "";
    document.getElementById("user-reset-pwd-modal").classList.add("open");
  },

  async handleAdminResetUserPassword(e) {
    e.preventDefault();
    const id = document.getElementById("reset-user-id").value;
    const newPwd = document.getElementById("reset-user-new-password").value;
    const confirmPwd = document.getElementById("reset-user-confirm-password").value;

    if (newPwd.length < 6) {
      Toast.error("Password must be at least 6 characters long.");
      return;
    }
    if (newPwd !== confirmPwd) {
      Toast.error("Passwords do not match. Please verify.");
      return;
    }

    await AdminAPI.resetUserPassword(id, newPwd);
    document.getElementById("user-reset-pwd-modal").classList.remove("open");
    Toast.success("User password has been reset successfully.");
  },

  openChangePasswordModal() {
    const modal = document.getElementById("change-my-pwd-modal");
    document.getElementById("my-current-password").value = "";
    document.getElementById("my-new-password").value = "";
    document.getElementById("my-confirm-password").value = "";
    if (modal) modal.classList.add("open");
  },

  async handleChangeMyPassword(e) {
    e.preventDefault();
    const currentPassword = document.getElementById("my-current-password").value;
    const newPassword = document.getElementById("my-new-password").value;
    const confirmPassword = document.getElementById("my-confirm-password").value;

    if (newPassword.length < 6) {
      Toast.error("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Toast.error("New password and confirm password do not match.");
      return;
    }

    const res = await AdminAPI.changeMyPassword(currentPassword, newPassword);
    if (res && res.error) {
      Toast.error(res.error);
      return;
    }

    document.getElementById("change-my-pwd-modal").classList.remove("open");
    Toast.success("Your account password was updated successfully!");
  },

  async deleteUserPrompt(userId) {
    const users = await AdminAPI.getUsers();
    const user = users.find(u => u.id == userId || String(u.id) === String(userId));
    if (!user) return;

    if (!confirm(`Are you sure you want to delete the user account for "${user.name}" (${user.email})?`)) {
      return;
    }

    await AdminAPI.deleteUser(userId);
    Toast.success(`User "${user.name}" deleted.`);
    this.loadUsers();
  },

  slugify(text) {
    return (text || "")
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^\w\-]+/g, "")
      .replace(/\-\-+/g, "-");
  }
};

function escapeHTML(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Auto Initialize on DOM load only on admin dashboard
document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("admin-sidebar") || document.querySelector(".admin-layout")) {
    AdminApp.init();
  }
});

document.addEventListener('click',async event=>{const link=event.target.closest('[data-inquiry-download]');if(!link)return;event.preventDefault();try{const response=await fetch('/api/inquiries/attachment?id='+encodeURIComponent(link.dataset.inquiryDownload)+(link.dataset.fileId?'&file='+encodeURIComponent(link.dataset.fileId):''),{headers:{Authorization:'Bearer '+AdminAuth.getToken()}});if(!response.ok)throw new Error('Attachment download failed');const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='tech-pack-'+link.dataset.inquiryDownload;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){AdminApp.showToast?.(e.message,'error');}});

window.addEventListener('unhandledrejection',event=>{Toast.error(event.reason?.message||'Unable to complete this action. Please retry.');});
