/**
 * 智启未来 — 动画模块
 * 实现各章节的入场动画和交互效果
 * 遵循设计原则：内容优先，动画服务内容
 */

// ========================================
// 导入共享工具函数
// ========================================
import { prefersReducedMotion } from './utils.js';

// ========================================
// 配置常量
// ========================================

/**
 * 动画配置
 */
const ANIMATION_CONFIG = {
  // 缓动函数
  easing: {
    standard: 'power3.out',
    elastic: 'back.out(1.7)',
    smooth: 'power2.inOut',
    fast: 'power4.out'
  },

  // 时长
  duration: {
    fast: 0.3,
    normal: 0.6,
    slow: 1.0,
    verySlow: 1.5
  },

  // 交错延迟
  stagger: {
    fast: 0.05,
    normal: 0.1,
    slow: 0.15,
    verySlow: 0.2
  },

  // 滚动触发位置
  scrollTrigger: {
    start: 'top 80%',
    end: 'top 20%',
    toggleActions: 'play none none reverse'
  }
};

/**
 * 延迟执行
 * @param {number} ms - 毫秒数
 * @returns {Promise} Promise对象
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ========================================
// S1 序章动画
// ========================================

/**
 * 初始化 S1 序章动画
 * 包含：Eyebrow 入场、标题逐行模糊入场、副标题入场、CTA 入场
 */
function initHeroAnimations() {
  // 检查元素是否存在
  const heroTitleLines = document.querySelectorAll('.hero-title__line');
  const heroSubtitle = document.querySelector('.hero-subtitle');
  const heroEyebrow = document.querySelector('.hero-eyebrow');
  const heroCta = document.querySelector('.hero-cta');

  if (heroTitleLines.length === 0) return;

  // 如果用户偏好减少动画，直接显示
  if (prefersReducedMotion()) {
    gsap.set([heroEyebrow, ...heroTitleLines, heroSubtitle, heroCta], {
      opacity: 1
    });
    return;
  }

  // 创建时间线
  const tl = gsap.timeline({ delay: 0.3 });

  // Eyebrow 入场
  if (heroEyebrow) {
    tl.fromTo(heroEyebrow,
      { opacity: 0, y: 16 },
      { opacity: 0.8, y: 0, duration: 0.8, ease: ANIMATION_CONFIG.easing.standard }
    );
  }

  // 标题逐行入场 — 渐显 + 上移（避免 blur 滤镜的 GPU 开销）
  heroTitleLines.forEach((line, i) => {
    tl.fromTo(line,
      { opacity: 0, y: 30 },
      {
        opacity: line.classList.contains('hero-title__line--dim') ? 0.7 : 1,
        y: 0,
        duration: 0.8,
        ease: ANIMATION_CONFIG.easing.standard
      },
      i === 0 ? '-=0.4' : '-=0.6'
    );
  });

  // 副标题入场
  if (heroSubtitle) {
    tl.fromTo(heroSubtitle,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.8, ease: ANIMATION_CONFIG.easing.standard },
      '-=0.6'
    );
  }

  // CTA 入场
  if (heroCta) {
    tl.fromTo(heroCta,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.6, ease: ANIMATION_CONFIG.easing.standard },
      '-=0.4'
    );
  }
}

// ========================================
// S2 数据觉醒动画
// ========================================

/**
 * 初始化 S2 数据觉醒动画
 * 包含：数据指标入场、图表绘制、洞察文字
 */
function initDataAnimations() {
  const section = document.querySelector('#s2');
  if (!section) return;

  // 尊重用户减少动画偏好
  if (prefersReducedMotion()) {
    section.querySelectorAll('.metric-card, .chart-wrapper, .insight').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 章节标题入场
  initSectionHeaderAnimation(section);

  // 数据指标卡片入场 — 卡片渐显，数字从上方掉落+弹性停止
  const metricCards = section.querySelectorAll('.metric-card');
  if (metricCards.length > 0) {
    gsap.fromTo(metricCards,
      { opacity: 0, y: 40 },
      {
        opacity: 1,
        y: 0,
        duration: ANIMATION_CONFIG.duration.normal,
        stagger: ANIMATION_CONFIG.stagger.normal,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: metricCards[0],
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );

    // 数字从上方掉落，弹性停止
    const metricValues = section.querySelectorAll('.metric-value');
    metricValues.forEach((el, i) => {
      gsap.fromTo(el,
        { opacity: 0, y: -30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          delay: 0.15 + i * 0.12,
          ease: ANIMATION_CONFIG.easing.elastic,
          scrollTrigger: {
            trigger: metricCards[0],
            start: ANIMATION_CONFIG.scrollTrigger.start,
            toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
          }
        }
      );
    });
  }

  // 图表入场
  const chartWrappers = section.querySelectorAll('.chart-wrapper');
  if (chartWrappers.length > 0) {
    gsap.fromTo(chartWrappers,
      { opacity: 0, y: 40 },
      {
        opacity: 1,
        y: 0,
        duration: ANIMATION_CONFIG.duration.normal,
        stagger: ANIMATION_CONFIG.stagger.slow,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: chartWrappers[0],
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }

  // 洞察文字入场
  const insight = section.querySelector('.insight');
  if (insight) {
    gsap.fromTo(insight,
      { opacity: 0, y: 30 },
      {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: insight,
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }
}

// ========================================
// S3 AI核心动画
// ========================================

/**
 * 初始化 S3 AI核心动画
 * 包含：核心卡片入场
 */
function initCoreAnimations() {
  const section = document.querySelector('#s3');
  if (!section) return;

  if (prefersReducedMotion()) {
    section.querySelectorAll('.section-header, .core-card').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 章节标题入场
  initSectionHeaderAnimation(section);

  // 核心卡片入场
  const coreCards = section.querySelectorAll('.core-card');
  if (coreCards.length > 0) {
    gsap.fromTo(coreCards,
      { opacity: 0, scale: 0.9 },
      {
        opacity: 1,
        scale: 1,
        duration: ANIMATION_CONFIG.duration.normal,
        stagger: ANIMATION_CONFIG.stagger.slow,
        ease: ANIMATION_CONFIG.easing.elastic,
        scrollTrigger: {
          trigger: coreCards[0],
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }
}

// ========================================
// S4 智慧生活动画
// ========================================

/**
 * 初始化 S4 智慧生活动画
 * 包含：Bento卡片四角飞入
 */
function initLifeAnimations() {
  const section = document.querySelector('#s4');
  if (!section) return;

  if (prefersReducedMotion()) {
    section.querySelectorAll('.section-header, .bento-card').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 章节标题入场
  initSectionHeaderAnimation(section);

  // Bento卡片入场
  const bentoCards = section.querySelectorAll('.bento-card');
  if (bentoCards.length > 0) {
    // 定义各卡片的入场方向
    const directions = [
      { x: -60, y: -60 },  // 左上
      { x: 60, y: -60 },   // 右上
      { x: -60, y: 60 },   // 左下
      { x: 60, y: 60 }     // 右下
    ];

    bentoCards.forEach((card, index) => {
      const dir = directions[index % directions.length];

      gsap.fromTo(card,
        { opacity: 0, x: dir.x, y: dir.y },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: ANIMATION_CONFIG.duration.normal,
          ease: ANIMATION_CONFIG.easing.standard,
          scrollTrigger: {
            trigger: card,
            start: ANIMATION_CONFIG.scrollTrigger.start,
            toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
          }
        }
      );
    });
  }
}

// ========================================
// S5 数智中国动画
// ========================================

/**
 * 初始化 S5 数智中国动画
 * 包含：城市视觉入场、时间轴绘制、节点激活、政策卡片入场
 */
function initChinaAnimations() {
  const section = document.querySelector('#s5');
  if (!section) return;

  if (prefersReducedMotion()) {
    section.querySelectorAll('.section-header, .china-visual, .timeline-node, .policy-card').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 章节标题入场
  initSectionHeaderAnimation(section);

  // 城市视觉入场
  const chinaVisual = section.querySelector('.china-visual');
  if (chinaVisual) {
    gsap.fromTo(chinaVisual,
      { opacity: 0, y: 60 },
      {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: chinaVisual,
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }

  // 时间轴线绘制
  const timelineLine = section.querySelector('.timeline-line');
  if (timelineLine) {
    gsap.fromTo(timelineLine,
      { scaleY: 0, transformOrigin: 'top center' },
      {
        scaleY: 1,
        duration: 0.8,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: timelineLine,
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }

  // 时间节点入场 — 从左侧滑入+缩放
  const timelineNodes = section.querySelectorAll('.timeline-node');
  if (timelineNodes.length > 0) {
    gsap.fromTo(timelineNodes,
      { opacity: 0, x: -30, scale: 0.95 },
      {
        opacity: 1,
        x: 0,
        scale: 1,
        duration: ANIMATION_CONFIG.duration.normal,
        stagger: ANIMATION_CONFIG.stagger.slow,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: timelineNodes[0],
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );

    // 时间轴圆点脉冲
    const timelineDots = section.querySelectorAll('.timeline-dot');
    timelineDots.forEach((dot, i) => {
      gsap.fromTo(dot,
        { scale: 0 },
        {
          scale: 1,
          duration: 0.5,
          delay: 0.3 + i * 0.15,
          ease: ANIMATION_CONFIG.easing.elastic,
          scrollTrigger: {
            trigger: timelineNodes[0],
            start: ANIMATION_CONFIG.scrollTrigger.start,
            toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
          }
        }
      );
    });
  }

  // 政策卡片入场
  const policyCards = section.querySelectorAll('.policy-card');
  if (policyCards.length > 0) {
    gsap.fromTo(policyCards,
      { opacity: 0, y: 40 },
      {
        opacity: 1,
        y: 0,
        duration: ANIMATION_CONFIG.duration.normal,
        stagger: ANIMATION_CONFIG.stagger.normal,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: policyCards[0],
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }
}

// ========================================
// S6 未来画布动画
// ========================================

/**
 * 初始化 S6 未来画布动画
 * 包含：未来卡片渐显
 */
function initFutureAnimations() {
  const section = document.querySelector('#s6');
  if (!section) return;

  if (prefersReducedMotion()) {
    section.querySelectorAll('.section-header, .future-timeline__node, .future-node').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 章节标题入场
  initSectionHeaderAnimation(section);

  // 时间轴节点入场
  const timelineNodes = section.querySelectorAll('.future-timeline__node');
  if (timelineNodes.length > 0) {
    gsap.fromTo(timelineNodes,
      { opacity: 0, x: -20 },
      {
        opacity: 1,
        x: 0,
        duration: 0.6,
        stagger: 0.15,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: section,
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }

  // 数据节点入场（从右侧滑入）
  const futureNodes = section.querySelectorAll('.future-node');
  if (futureNodes.length > 0) {
    gsap.fromTo(futureNodes,
      { opacity: 0, x: 60 },
      {
        opacity: 1,
        x: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: ANIMATION_CONFIG.easing.standard,
        scrollTrigger: {
          trigger: section,
          start: ANIMATION_CONFIG.scrollTrigger.start,
          toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
        }
      }
    );
  }
}

// ========================================
// S7 尾声动画
// ========================================

/**
 * 初始化 S7 尾声动画
 * 包含：文字汇聚、光晕收缩、渐隐
 */
function initEndingAnimations() {
  const section = document.querySelector('#s7');
  if (!section) return;

  if (prefersReducedMotion()) {
    section.querySelectorAll('.ending-line, .ending-glow').forEach(el => {
      el.style.opacity = '1';
    });
    return;
  }

  // 文字行入场 — 从更远的不同方向汇聚
  const endingLines = section.querySelectorAll('.ending-line');
  if (endingLines.length > 0) {
    // 定义各文字行的初始位置（从分散到汇聚，加大偏移量）
    const positions = [
      { x: -80, y: -40 },
      { x: 80, y: 0 },
      { x: -40, y: 40 }
    ];

    endingLines.forEach((line, index) => {
      const pos = positions[index % positions.length];

      gsap.fromTo(line,
        { opacity: 0, x: pos.x, y: pos.y, scale: 0.9 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.8,
          delay: index * 0.3,
          ease: ANIMATION_CONFIG.easing.standard,
          scrollTrigger: {
            trigger: section,
            start: 'top 60%',
            toggleActions: 'play none none reverse'
          }
        }
      );
    });
  }

  // 光晕收缩动画
  const endingGlow = section.querySelector('.ending-glow');
  if (endingGlow) {
    gsap.fromTo(endingGlow,
      { scale: 2, opacity: 0 },
      {
        scale: 1,
        opacity: 0.2,
        duration: 1.5,
        ease: ANIMATION_CONFIG.easing.smooth,
        scrollTrigger: {
          trigger: section,
          start: 'top 60%',
          toggleActions: 'play none none reverse'
        }
      }
    );
  }
}

// ========================================
// 通用动画函数
// ========================================

/**
 * 初始化章节标题入场动画
 * @param {HTMLElement} section - 章节元素
 */
function initSectionHeaderAnimation(section) {
  const header = section.querySelector('.section-header');
  if (!header) return;

  const eyebrow = header.querySelector('.eyebrow');
  const title = header.querySelector('.section-title');
  const subtitle = header.querySelector('.section-subtitle');

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: header,
      start: ANIMATION_CONFIG.scrollTrigger.start,
      toggleActions: ANIMATION_CONFIG.scrollTrigger.toggleActions
    }
  });

  // Eyebrow 入场
  if (eyebrow) {
    tl.fromTo(eyebrow,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, ease: ANIMATION_CONFIG.easing.standard }
    );
  }

  // 标题入场
  if (title) {
    tl.fromTo(title,
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.8, ease: ANIMATION_CONFIG.easing.standard },
      '-=0.3'
    );
  }

  // 副标题入场
  if (subtitle) {
    tl.fromTo(subtitle,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, ease: ANIMATION_CONFIG.easing.standard },
      '-=0.4'
    );
  }
}

// ========================================
// 数字计数动画
// ========================================

/**
 * 初始化数字计数动画
 * 为所有 .counter 元素添加计数动画
 */
function initCounterAnimations() {
  const counters = document.querySelectorAll('.counter');
  if (counters.length === 0) return;

  // 尊重用户减少动画偏好：直接显示最终值
  if (prefersReducedMotion()) {
    counters.forEach(counter => {
      const targetValue = parseFloat(counter.dataset.value) || 0;
      const suffix = counter.dataset.suffix || '';
      const prefix = counter.dataset.prefix || '';
      const decimals = parseInt(counter.dataset.decimals) || 0;
      counter.textContent = prefix + formatNumber(targetValue, decimals) + suffix;
    });
    return;
  }

  counters.forEach(counter => {
    const targetValue = parseFloat(counter.dataset.value) || 0;
    const suffix = counter.dataset.suffix || '';
    const prefix = counter.dataset.prefix || '';
    const decimals = parseInt(counter.dataset.decimals) || 0;

    // 创建计数对象
    const obj = { value: 0 };

    gsap.to(obj, {
      value: targetValue,
      duration: 0.8,
      ease: ANIMATION_CONFIG.easing.fast,
      scrollTrigger: {
        trigger: counter,
        start: ANIMATION_CONFIG.scrollTrigger.start,
        toggleActions: 'play none none reverse'
      },
      onUpdate: () => {
        // 格式化数字（添加千位分隔符）
        const formattedValue = formatNumber(obj.value, decimals);
        counter.textContent = prefix + formattedValue + suffix;
      }
    });
  });
}

/**
 * 格式化数字
 * @param {number} value - 数字值
 * @param {number} decimals - 小数位数
 * @returns {string} 格式化后的数字
 */
function formatNumber(value, decimals) {
  const parts = value.toFixed(decimals).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

// ========================================
// 动画管理器
// ========================================

/**
 * 动画管理器
 * 统一管理所有动画的初始化和销毁
 */
class AnimationManager {
  constructor() {
    this.isInitialized = false;
  }

  /**
   * 初始化所有动画
   */
  init() {
    if (this.isInitialized) return;

    // 注册 ScrollTrigger
    gsap.registerPlugin(ScrollTrigger);

    // 设置全局配置
    gsap.defaults({
      ease: ANIMATION_CONFIG.easing.standard,
      duration: ANIMATION_CONFIG.duration.normal
    });

    // 初始化各章节动画
    initHeroAnimations();
    initDataAnimations();
    initCoreAnimations();
    initLifeAnimations();
    initChinaAnimations();
    initFutureAnimations();
    initEndingAnimations();

    // 初始化数字计数动画
    initCounterAnimations();

    this.isInitialized = true;
  }

  /**
   * 刷新 ScrollTrigger
   */
  refresh() {
    ScrollTrigger.refresh();
  }

  /**
   * 销毁所有动画
   */
  destroy() {
    ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    this.isInitialized = false;
  }
}

// ========================================
// 导出
// ========================================

export {
  AnimationManager,
  ANIMATION_CONFIG,
  initHeroAnimations,
  initDataAnimations,
  initCoreAnimations,
  initLifeAnimations,
  initChinaAnimations,
  initFutureAnimations,
  initEndingAnimations,
  initCounterAnimations
};

// 浏览器环境挂载
if (typeof window !== 'undefined') {
  window.AnimationManager = AnimationManager;
}
