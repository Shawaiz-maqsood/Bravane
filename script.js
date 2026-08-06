document.addEventListener('DOMContentLoaded', () => {
  // Passive Throttled Header Scroll Effect
  const header = document.querySelector('header');
  let ticking = false;
  if (header) {
    window.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 50) {
            header.classList.add('scrolled');
          } else {
            header.classList.remove('scrolled');
          }
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // Zero-Jank High Performance Intersection Observer for Reveal Animations
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('active');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('active'));
  }

  // Active Navigation Link Highlighter
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPath || (currentPath === '' && href === 'index.html')) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Mobile Menu Drawer with Icon Swap and Overlay
  const mobileToggle = document.querySelector('.mobile-toggle');
  const navLinks = document.querySelector('.nav-links');
  
  // Create backdrop overlay for mobile drawer if missing
  let overlay = document.querySelector('.nav-overlay');
  if (!overlay && mobileToggle && navLinks) {
    overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.6);backdrop-filter:blur(4px);z-index:998;opacity:0;pointer-events:none;transition:opacity 0.3s ease;';
    document.body.appendChild(overlay);
  }

  function toggleMobileMenu(open) {
    if (!mobileToggle || !navLinks) return;
    const isShowing = open !== undefined ? open : !navLinks.classList.contains('show');
    navLinks.classList.toggle('show', isShowing);
    mobileToggle.setAttribute('aria-expanded', isShowing);
    
    // Icon swap
    const icon = mobileToggle.querySelector('i');
    if (icon) {
      icon.className = isShowing ? 'fas fa-times' : 'fas fa-bars';
    }

    if (overlay) {
      overlay.style.opacity = isShowing ? '1' : '0';
      overlay.style.pointerEvents = isShowing ? 'auto' : 'none';
    }

    document.body.style.overflow = isShowing ? 'hidden' : '';
  }

  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => toggleMobileMenu());
  }

  if (overlay) {
    overlay.addEventListener('click', () => toggleMobileMenu(false));
  }

  // Close mobile nav on link click
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => toggleMobileMenu(false));
  });

  // Smooth scrolling for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId !== '#') {
        const target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({
            behavior: 'smooth'
          });
        }
      }
    });
  });

  // Hero Slider
  const slides = document.querySelectorAll('.slide');
  const prevBtn = document.querySelector('.prev-slide');
  const nextBtn = document.querySelector('.next-slide');
  const dotsContainer = document.querySelector('.slider-dots');
  
  if (slides.length > 0) {
    let currentSlide = 0;
    let slideInterval;

    // Create dots if container exists
    if (dotsContainer) {
      dotsContainer.innerHTML = '';
      slides.forEach((_, index) => {
        const dot = document.createElement('div');
        dot.classList.add('dot');
        if (index === 0) dot.classList.add('active');
        dot.addEventListener('click', () => goToSlide(index));
        dotsContainer.appendChild(dot);
      });
    }

    function goToSlide(n) {
      if (!slides[currentSlide]) return;
      slides[currentSlide].classList.remove('active');
      
      const dots = document.querySelectorAll('.dot');
      if (dots[currentSlide]) {
        dots[currentSlide].classList.remove('active');
      }
      
      currentSlide = (n + slides.length) % slides.length;
      
      if (slides[currentSlide]) {
        slides[currentSlide].classList.add('active');
      }
      if (dots[currentSlide]) {
        dots[currentSlide].classList.add('active');
      }
      resetInterval();
    }

    function nextSlide() {
      goToSlide(currentSlide + 1);
    }

    function prevSlide() {
      goToSlide(currentSlide - 1);
    }

    function resetInterval() {
      clearInterval(slideInterval);
      slideInterval = setInterval(nextSlide, 6000);
    }

    // Start auto-slide
    resetInterval();
  }

  // Dynamic Sticky Back to Top Button Engine
  let backToTopBtn = document.getElementById('back-to-top');
  if (!backToTopBtn) {
    backToTopBtn = document.createElement('button');
    backToTopBtn.id = 'back-to-top';
    backToTopBtn.className = 'back-to-top';
    backToTopBtn.setAttribute('aria-label', 'Scroll to top of page');
    backToTopBtn.setAttribute('title', 'Back to top');
    backToTopBtn.innerHTML = '<i class="fas fa-arrow-up" aria-hidden="true"></i>';
    document.body.appendChild(backToTopBtn);
  }

  window.addEventListener('scroll', () => {
    if (window.scrollY > 300) {
      backToTopBtn.classList.add('visible');
    } else {
      backToTopBtn.classList.remove('visible');
    }
  }, { passive: true });

  backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Dynamic Floating WhatsApp Widget Engine
  let whatsappWidget = document.querySelector('.floating-whatsapp-widget');
  if (!whatsappWidget) {
    whatsappWidget = document.createElement('a');
    whatsappWidget.className = 'floating-whatsapp-widget';
    whatsappWidget.href = 'https://wa.me/923440648272?text=Hello%20Bravane%20Team%2C%20I%20would%20like%20to%20request%20a%20manufacturing%20quote%20for%20my%20clothing%20brand.';
    whatsappWidget.target = '_blank';
    whatsappWidget.rel = 'noopener noreferrer';
    whatsappWidget.setAttribute('aria-label', 'Chat with Bravane Industry direct factory team on WhatsApp');
    whatsappWidget.innerHTML = `
      <div class="whatsapp-notification-badge">
        <span class="online-indicator"></span>
        <span class="badge-text">Chat with us now</span>
      </div>
      <div class="whatsapp-icon-btn">
        <i class="fab fa-whatsapp" aria-hidden="true"></i>
      </div>
    `;
    document.body.appendChild(whatsappWidget);
  }

  // Interactive Blog Grid Pagination Engine
  const blogCards = document.querySelectorAll('.blog-card[data-page]');
  const pageBtns = document.querySelectorAll('.blog-page-btn[data-target-page]');
  const prevBlogBtn = document.querySelector('.blog-prev-btn');
  const nextBlogBtn = document.querySelector('.blog-next-btn');

  if (blogCards.length > 0 && pageBtns.length > 0) {
    let currentPage = 1;
    const maxPages = 3;

    function renderBlogPage(page) {
      currentPage = page;
      blogCards.forEach(card => {
        const cardPage = parseInt(card.getAttribute('data-page'), 10);
        if (cardPage === currentPage) {
          card.style.display = 'flex';
          card.classList.add('active');
        } else {
          card.style.display = 'none';
        }
      });

      pageBtns.forEach(btn => {
        const targetPage = parseInt(btn.getAttribute('data-target-page'), 10);
        if (targetPage === currentPage) {
          btn.style.background = 'var(--primary)';
          btn.style.borderColor = 'var(--primary)';
          btn.style.color = '#ffffff';
          btn.classList.add('active');
        } else {
          btn.style.background = 'var(--bg-dark)';
          btn.style.borderColor = 'var(--border)';
          btn.style.color = 'var(--text-main)';
          btn.classList.remove('active');
        }
      });

      // Scroll to blog grid top smoothly if user interacted
      const blogGrid = document.querySelector('#blog-grid');
      if (blogGrid && window.scrollY > 300) {
        blogGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    pageBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const page = parseInt(btn.getAttribute('data-target-page'), 10);
        renderBlogPage(page);
      });
    });

    if (prevBlogBtn) {
      prevBlogBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (currentPage > 1) {
          renderBlogPage(currentPage - 1);
        }
      });
    }

    if (nextBlogBtn) {
      nextBlogBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (currentPage < maxPages) {
          renderBlogPage(currentPage + 1);
        }
      });
    }
  }
});
