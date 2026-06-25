/**
 * 智启未来 — 导航模块
 * 实现左侧章节导航的功能
 * 包含：高亮同步、点击跳转、滚动监听
 *
 * Scroll 系统：统一使用 GSAP ScrollToPlugin
 */

// ========================================
// 导入共享工具函数
// ========================================
import { throttle } from './utils.js';

// ========================================
// 注册 GSAP 插件（容错处理）
// ========================================
if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined' && typeof ScrollToPlugin !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
} else {
  console.warn('GSAP 或插件未加载，导航平滑滚动将使用原生行为');
}

// ========================================
// 配置常量
// ========================================

/**
 * 导航配置
 */
const NAV_CONFIG = {
  // 滚动检测阈值
  scrollThreshold: 0.3,

  // 平滑滚动时长（秒）
  smoothScrollDuration: 0.8,

  // 节流延迟（毫秒）
  throttleDelay: 100
};

/**
 * 平滑滚动到目标位置（GSAP ScrollToPlugin）
 * @param {number} targetY - 目标Y坐标
 * @param {number} duration - 动画时长（秒）
 */
function smoothScrollTo(targetY, duration) {
  if (typeof gsap === 'undefined' || typeof ScrollToPlugin === 'undefined') {
    // GSAP 未加载，降级为原生平滑滚动
    window.scrollTo({ top: targetY, behavior: 'smooth' });
    return;
  }
  gsap.to(window, {
    scrollTo: { y: targetY, autoKill: false },
    duration: duration,
    ease: 'power3.inOut'
  });
}

// ========================================
// 导航类
// ========================================

/**
 * 导航管理器
 * 管理左侧章节导航的所有功能
 */
class Navigation {
  /**
   * @param {Object} options - 配置选项
   */
  constructor(options = {}) {
    // 配置
    this.config = { ...NAV_CONFIG, ...options };

    // DOM 元素
    this.nav = document.querySelector('.nav');
    this.navDots = document.querySelectorAll('.nav-dot');
    this.sections = document.querySelectorAll('.section');

    // 状态
    this.activeSection = null;
    this.isScrolling = false;

    // 事件监听器引用（用于 destroy 时正确移除）
    this._clickHandlers = [];
    this._scrollHandler = null;
    this._keydownHandler = null;

    // 初始化
    this.init();
  }

  /**
   * 初始化导航
   */
  init() {
    if (!this.nav || this.navDots.length === 0) {
      console.warn('导航元素未找到');
      return;
    }

    // 绑定事件
    this.bindEvents();

    // 初始化高亮
    this.updateActiveSection();
  }

  /**
   * 绑定事件监听器
   * 所有监听器保存引用，确保 destroy 时可正确移除
   */
  bindEvents() {
    // 点击导航圆点（每个 dot 保存独立的 handler 引用）
    this.navDots.forEach(dot => {
      const handler = (e) => {
        e.preventDefault();
        this.handleClick(dot);
      };
      dot.addEventListener('click', handler);
      this._clickHandlers.push({ dot, handler });
    });

    // 滚动监听（节流，保存节流后的函数引用）
    this._scrollHandler = throttle(() => {
      this.updateActiveSection();
    }, this.config.throttleDelay);
    window.addEventListener('scroll', this._scrollHandler);

    // 键盘导航
    this._keydownHandler = (e) => {
      this.handleKeydown(e);
    };
    document.addEventListener('keydown', this._keydownHandler);
  }

  /**
   * 处理导航点击
   * @param {HTMLElement} dot - 被点击的导航圆点
   */
  handleClick(dot) {
    const sectionId = dot.getAttribute('data-section');
    const targetSection = document.getElementById(sectionId);

    if (!targetSection) return;

    // 锁定高亮：滚动动画期间不被 updateActiveSection 覆盖
    this._scrollSource = 'nav';
    this.setActiveDot(dot);

    // 计算目标位置
    const targetY = targetSection.offsetTop;

    // 平滑滚动
    smoothScrollTo(targetY, this.config.smoothScrollDuration);

    // 动画结束后解锁（预留余量确保动画已完成）
    clearTimeout(this._scrollLockTimer);
    this._scrollLockTimer = setTimeout(() => {
      this._scrollSource = null;
    }, this.config.smoothScrollDuration * 1000 + 200);
  }

  /**
   * 处理键盘导航
   * @param {KeyboardEvent} e - 键盘事件
   */
  handleKeydown(e) {
    // 只在没有焦点在输入框时处理
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      return;
    }

    const currentIndex = this.getActiveIndex();

    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        e.preventDefault();
        this.navigateToIndex(currentIndex - 1);
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        e.preventDefault();
        this.navigateToIndex(currentIndex + 1);
        break;
      case 'Home':
        e.preventDefault();
        this.navigateToIndex(0);
        break;
      case 'End':
        e.preventDefault();
        this.navigateToIndex(this.sections.length - 1);
        break;
    }
  }

  /**
   * 导航到指定索引
   * @param {number} index - 目标索引
   */
  navigateToIndex(index) {
    if (index < 0 || index >= this.sections.length) return;

    // 锁定高亮
    this._scrollSource = 'nav';
    this.setActiveDot(this.navDots[index]);

    const targetSection = this.sections[index];
    const targetY = targetSection.offsetTop;

    smoothScrollTo(targetY, this.config.smoothScrollDuration);

    clearTimeout(this._scrollLockTimer);
    this._scrollLockTimer = setTimeout(() => {
      this._scrollSource = null;
    }, this.config.smoothScrollDuration * 1000 + 200);
  }

  /**
   * 更新当前激活的章节
   * 策略：找到最后一个「章节顶部已进入视口上方 1/3」的章节
   * 比中心点检测更精准，尤其在章节高度不一致时
   */
  updateActiveSection() {
    // 导航点击/键盘触发的滚动动画期间，跳过检测（避免高亮闪烁）
    if (this._scrollSource === 'nav') return;

    const scrollPosition = window.scrollY;
    const windowHeight = window.innerHeight;
    const threshold = scrollPosition + windowHeight * 0.35;

    // 找到当前可见的章节（最后一个顶部低于阈值的）
    let activeIndex = 0;

    this.sections.forEach((section, index) => {
      if (section.offsetTop <= threshold) {
        activeIndex = index;
      }
    });

    // 更新高亮
    this.setActiveDot(this.navDots[activeIndex]);
  }

  /**
   * 设置激活的导航圆点
   * @param {HTMLElement} activeDot - 要激活的圆点
   */
  setActiveDot(activeDot) {
    if (!activeDot) return;

    // 移除所有激活状态
    this.navDots.forEach(dot => {
      dot.classList.remove('active');
    });

    // 添加激活状态
    activeDot.classList.add('active');

    // 更新当前章节
    this.activeSection = activeDot.getAttribute('data-section');
  }

  /**
   * 获取当前激活的索引
   * @returns {number} 当前索引
   */
  getActiveIndex() {
    let activeIndex = 0;

    this.navDots.forEach((dot, index) => {
      if (dot.classList.contains('active')) {
        activeIndex = index;
      }
    });

    return activeIndex;
  }

  /**
   * 获取当前激活的章节ID
   * @returns {string} 章节ID
   */
  getActiveSection() {
    return this.activeSection;
  }

  /**
   * 显示导航
   */
  show() {
    if (this.nav) {
      this.nav.style.display = 'block';
    }
  }

  /**
   * 隐藏导航
   */
  hide() {
    if (this.nav) {
      this.nav.style.display = 'none';
    }
  }

  /**
   * 销毁导航
   * 使用保存的引用精确移除每个监听器
   */
  destroy() {
    // 清除滚动锁定定时器
    clearTimeout(this._scrollLockTimer);

    // 移除点击监听器
    this._clickHandlers.forEach(({ dot, handler }) => {
      dot.removeEventListener('click', handler);
    });
    this._clickHandlers = [];

    // 移除滚动监听器
    if (this._scrollHandler) {
      window.removeEventListener('scroll', this._scrollHandler);
      this._scrollHandler = null;
    }

    // 移除键盘监听器
    if (this._keydownHandler) {
      document.removeEventListener('keydown', this._keydownHandler);
      this._keydownHandler = null;
    }
  }
}

// ========================================
// AI 助手面板
// ========================================

/**
 * AI 助手管理器
 * 管理右下角 AI 助手面板的展开/关闭
 */
class AIAssistant {
  constructor() {
    // DOM 元素
    this.container = document.getElementById('aiAssistant');
    this.trigger = this.container?.querySelector('.ai-assistant__trigger');
    this.panel = this.container?.querySelector('.ai-assistant__panel');
    this.closeBtn = this.container?.querySelector('.ai-assistant__close');
    this.input = this.container?.querySelector('.ai-assistant__input');
    this.sendBtn = this.container?.querySelector('.ai-assistant__send');

    // 状态
    this.isOpen = false;

    // 事件监听器引用（用于 destroy 时移除）
    this._triggerHandler = null;
    this._closeHandler = null;
    this._sendHandler = null;
    this._inputKeyHandler = null;
    this._outsideClickHandler = null;
    this._escKeyHandler = null;

    // 初始化
    this.init();
  }

  /**
   * 初始化 AI 助手
   */
  init() {
    if (!this.container) return;

    this.bindEvents();
  }

  /**
   * 绑定事件
   * 所有监听器保存引用，确保 destroy 时可移除
   */
  bindEvents() {
    // 触发按钮点击
    if (this.trigger) {
      this._triggerHandler = () => this.toggle();
      this.trigger.addEventListener('click', this._triggerHandler);
    }

    // 关闭按钮点击
    if (this.closeBtn) {
      this._closeHandler = () => this.close();
      this.closeBtn.addEventListener('click', this._closeHandler);
    }

    // 发送按钮点击
    if (this.sendBtn) {
      this._sendHandler = () => this.handleSend();
      this.sendBtn.addEventListener('click', this._sendHandler);
    }

    // 输入框回车
    if (this.input) {
      this._inputKeyHandler = (e) => {
        if (e.key === 'Enter') {
          this.handleSend();
        }
      };
      this.input.addEventListener('keydown', this._inputKeyHandler);
    }

    // 点击外部关闭
    this._outsideClickHandler = (e) => {
      if (this.isOpen && !this.container.contains(e.target)) {
        this.close();
      }
    };
    document.addEventListener('click', this._outsideClickHandler);

    // ESC 键关闭
    this._escKeyHandler = (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    };
    document.addEventListener('keydown', this._escKeyHandler);
  }

  /**
   * 切换面板状态
   */
  toggle() {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  /**
   * 打开面板
   */
  open() {
    if (!this.panel) return;

    this.panel.hidden = false;
    this.isOpen = true;

    // 更新 ARIA 属性
    if (this.trigger) {
      this.trigger.setAttribute('aria-expanded', 'true');
    }

    // 聚焦输入框
    if (this.input) {
      setTimeout(() => this.input.focus(), 100);
    }
  }

  /**
   * 关闭面板
   */
  close() {
    if (!this.panel) return;

    this.panel.hidden = true;
    this.isOpen = false;

    // 更新 ARIA 属性
    if (this.trigger) {
      this.trigger.setAttribute('aria-expanded', 'false');
    }
  }

  /**
   * 处理发送消息
   */
  handleSend() {
    const message = this.input?.value.trim();
    if (!message) return;

    // 清空输入框
    this.input.value = '';

    // 添加用户消息到面板
    this.addMessage(message, 'user');

    // 清除上一次未完成的回复定时器
    if (this._replyTimer) {
      clearTimeout(this._replyTimer);
    }

    // 模拟 AI 回复（实际项目中可接入 AI API）
    this._replyTimer = setTimeout(() => {
      this._replyTimer = null;
      const response = this.generateResponse(message);
      this.addMessage(response, 'ai');
    }, 500);
  }

  /**
   * 添加消息到面板
   * @param {string} text - 消息文本
   * @param {string} type - 消息类型（user/ai）
   */
  addMessage(text, type) {
    const body = this.container?.querySelector('.ai-assistant__body');
    if (!body) return;

    const messageDiv = document.createElement('div');
    messageDiv.className = `ai-assistant__message ai-assistant__message--${type}`;
    const p = document.createElement('p');
    p.textContent = text;
    messageDiv.appendChild(p);

    body.appendChild(messageDiv);
    body.scrollTop = body.scrollHeight;
  }

  /**
   * 生成回复（简单模拟）
   * @param {string} message - 用户消息
   * @returns {string} AI 回复
   */
  generateResponse(message) {
    // 简单的关键词匹配回复
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('页面') || lowerMessage.includes('内容')) {
      return '这个页面展示了AI如何改变我们的生活，从数据觉醒到智慧生活，再到数智中国的发展成就。';
    }

    if (lowerMessage.includes('ai') || lowerMessage.includes('人工智能')) {
      return '人工智能正在深刻改变我们的世界。从医疗诊断到交通调度，从个性化学习到智能家居，AI无处不在。';
    }

    if (lowerMessage.includes('中国') || lowerMessage.includes('数字化')) {
      return '中国在数字化转型方面取得了显著成就，包括数字经济规模增长、智能制造试点、数据要素市场建设等。';
    }

    return '感谢您的提问！您可以问我关于页面内容、AI应用或中国数字化发展的问题。';
  }

  /**
   * 销毁 AI 助手
   * 移除所有事件监听器
   */
  destroy() {
    // 清除待执行的回复定时器
    if (this._replyTimer) {
      clearTimeout(this._replyTimer);
      this._replyTimer = null;
    }

    if (this._triggerHandler && this.trigger) {
      this.trigger.removeEventListener('click', this._triggerHandler);
    }
    if (this._closeHandler && this.closeBtn) {
      this.closeBtn.removeEventListener('click', this._closeHandler);
    }
    if (this._sendHandler && this.sendBtn) {
      this.sendBtn.removeEventListener('click', this._sendHandler);
    }
    if (this._inputKeyHandler && this.input) {
      this.input.removeEventListener('keydown', this._inputKeyHandler);
    }
    if (this._outsideClickHandler) {
      document.removeEventListener('click', this._outsideClickHandler);
    }
    if (this._escKeyHandler) {
      document.removeEventListener('keydown', this._escKeyHandler);
    }

    this._triggerHandler = null;
    this._closeHandler = null;
    this._sendHandler = null;
    this._inputKeyHandler = null;
    this._outsideClickHandler = null;
    this._escKeyHandler = null;
  }
}

// ========================================
// 导出
// ========================================

export {
  Navigation,
  AIAssistant,
  NAV_CONFIG
};

// 浏览器环境挂载
if (typeof window !== 'undefined') {
  window.Navigation = Navigation;
  window.AIAssistant = AIAssistant;
}
