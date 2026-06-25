/**
 * ========================================
 * 智启未来 — AI赋能新生活
 * 主入口文件
 * ========================================
 *
 * 项目架构：
 * - 模块化设计，各功能独立封装
 * - 统一的生命周期管理
 * - 完善的错误处理机制
 * - 性能监控与自适应降级
 *
 * 设计原则：
 * - 内容优先，视觉其次，特效最后
 * - 不为动画牺牲信息表达
 *
 * @author 智启未来团队
 * @version 1.0.0
 */

// ========================================
// 模块导入
// ========================================

// 核心模块
import { ParticleSystem } from './particles.js';
import { AnimationManager } from './animations.js';
import { Navigation, AIAssistant } from './navigation.js';
import { ChartManager } from './charts.js';

// 共享工具函数
import { debounce, prefersReducedMotion } from './utils.js';

// ========================================
// 全局配置
// ========================================

/**
 * 应用配置
 * 集中管理所有可配置参数
 */
const APP_CONFIG = {
  // 应用信息
  name: '智启未来',
  version: '1.0.0',

  // 性能配置
  performance: {
    // FPS 阈值
    fpsThresholds: {
      high: 50,       // 高性能
      medium: 30,     // 中等性能
      low: 20         // 低性能
    },
    // 粒子数量乘数
    particleMultipliers: {
      high: 1.0,      // 100% 粒子
      medium: 0.75,   // 75% 粒子
      low: 0.5,       // 50% 粒子
      minimal: 0      // 关闭粒子
    },
    // 性能采样间隔（毫秒）
    sampleInterval: 1000,
    // FPS 采样窗口大小
    sampleWindowSize: 60
  },

  // 响应式断点
  breakpoints: {
    mobile: 768,
    tablet: 1024,
    desktop: 1400
  },

  // 功能开关
  features: {
    particles: true,        // 粒子系统
    animations: true,       // 动画效果
    charts: true,           // 图表可视化
    aiAssistant: true,      // AI 助手
    mouseGlow: true,        // 鼠标光晕
    noiseLayer: true,       // 噪点层
    gridTexture: true       // 网格纹理
  }
};

// ========================================
// 工具函数
// ========================================

/**
 * 为横向滚动容器添加鼠标拖拽 + 惯性动量 + Shift 滚轮支持
 * 桌面端鼠标滚轮只能垂直滚动，此函数让用户体验更自然
 */
function initHorizontalDragScroll() {
  document.querySelectorAll('.future-nodes').forEach(container => {
    let isDragging = false;
    let lastX = 0;

    // 惯性：记录最近几帧的速度，松手后继续滑行
    const velocityRing = [];
    let momentumId = null;

    function startMomentum() {
      if (momentumId) cancelAnimationFrame(momentumId);

      // 取最近 6 帧的加权平均速度（越近权重越大）
      const len = Math.min(velocityRing.length, 6);
      if (len === 0) return;
      let v = 0;
      for (let i = velocityRing.length - len; i < velocityRing.length; i++) {
        v += velocityRing[i] * ((i - (velocityRing.length - len) + 1) / len);
      }
      v /= (len * (len + 1) / 2 / len); // 归一化权重

      if (Math.abs(v) < 0.3) { momentumId = null; return; }

      const friction = 0.94;

      function step() {
        v *= friction;
        if (Math.abs(v) < 0.2) { momentumId = null; return; }
        container.scrollLeft -= v;
        momentumId = requestAnimationFrame(step);
      }
      momentumId = requestAnimationFrame(step);
    }

    // --- 拖拽 ---
    container.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (momentumId) { cancelAnimationFrame(momentumId); momentumId = null; }

      isDragging = true;
      lastX = e.pageX;
      velocityRing.length = 0;
      container.style.cursor = 'grabbing';
      container.style.userSelect = 'none';
    });

    // mousemove / mouseup 绑在 window 上，防止鼠标拖出容器后事件丢失
    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      e.preventDefault();
      const dx = e.pageX - lastX;
      lastX = e.pageX;
      container.scrollLeft -= dx;
      velocityRing.push(dx);
      if (velocityRing.length > 12) velocityRing.shift();
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      container.style.cursor = '';
      container.style.userSelect = '';
      startMomentum();
    });

    // --- Shift + 滚轮 → 横向滚动 ---
    container.addEventListener('wheel', (e) => {
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        container.scrollLeft += e.deltaY || e.deltaX;
      }
    }, { passive: false });
  });
}

/**
 * 日志工具
 * 统一管理日志输出，支持不同级别
 */
const Logger = {
  /**
   * 信息日志
   * @param {string} message - 日志消息
   * @param {*} data - 附加数据
   */
  info(message, data = null) {
    console.log(`[INFO] ${message}`, data || '');
  },

  /**
   * 警告日志
   * @param {string} message - 日志消息
   * @param {*} data - 附加数据
   */
  warn(message, data = null) {
    console.warn(`[WARN] ${message}`, data || '');
  },

  /**
   * 错误日志
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象
   */
  error(message, error = null) {
    console.error(`[ERROR] ${message}`, error || '');
  },

  /**
   * 调试日志（仅开发环境）
   * @param {string} message - 日志消息
   * @param {*} data - 附加数据
   */
  debug(message, data = null) {
    if (this.isDevelopment()) {
      console.debug(`[DEBUG] ${message}`, data || '');
    }
  },

  /**
   * 判断是否为开发环境
   * @returns {boolean}
   */
  isDevelopment() {
    return window.location.hostname === 'localhost' ||
           window.location.hostname === '127.0.0.1' ||
           window.location.hostname === '';
  }
};

/**
 * 设备检测工具
 */
const DeviceDetector = {
  /**
   * 检测是否为移动设备
   * @returns {boolean}
   */
  isMobile() {
    return window.innerWidth < APP_CONFIG.breakpoints.mobile;
  },

  /**
   * 检测是否为平板设备
   * @returns {boolean}
   */
  isTablet() {
    return window.innerWidth >= APP_CONFIG.breakpoints.mobile &&
           window.innerWidth < APP_CONFIG.breakpoints.tablet;
  },

  /**
   * 检测是否为桌面设备
   * @returns {boolean}
   */
  isDesktop() {
    return window.innerWidth >= APP_CONFIG.breakpoints.tablet;
  },

  /**
   * 检测是否支持触摸
   * @returns {boolean}
   */
  isTouchDevice() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  },

  /**
   * 检测是否支持减少动画
   * @returns {boolean}
   */
  prefersReducedMotion() {
    return prefersReducedMotion();
  },

  /**
   * 检测设备像素比
   * @returns {number}
   */
  getDevicePixelRatio() {
    return window.devicePixelRatio || 1;
  },

  /**
   * 获取设备类型
   * @returns {string} 'mobile' | 'tablet' | 'desktop'
   */
  getDeviceType() {
    if (this.isMobile()) return 'mobile';
    if (this.isTablet()) return 'tablet';
    return 'desktop';
  }
};

/**
 * 性能监控器
 * 监控 FPS 并根据性能调整功能
 */
class PerformanceMonitor {
  constructor() {
    // FPS 相关
    this.fps = 60;
    this.frameCount = 0;
    this.lastTime = performance.now();
    this.fpsHistory = [];

    // 性能等级
    this.performanceLevel = 'high'; // high, medium, low, minimal

    // 监控状态
    this.isMonitoring = false;
    this.animationId = null;

    // 回调函数
    this.onPerformanceChange = null;
  }

  /**
   * 启动性能监控
   */
  start() {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.lastTime = performance.now();
    this.monitor();

    Logger.info('性能监控已启动');
  }

  /**
   * 暂停性能监控
   */
  pause() {
    this.isMonitoring = false;

    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * 恢复性能监控
   */
  resume() {
    if (!this.isMonitoring) {
      this.start();
    }
  }

  /**
   * 监控循环
   */
  monitor() {
    if (!this.isMonitoring) return;

    this.frameCount++;
    const currentTime = performance.now();
    const elapsed = currentTime - this.lastTime;

    // 每秒计算一次 FPS
    if (elapsed >= APP_CONFIG.performance.sampleInterval) {
      this.fps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameCount = 0;
      this.lastTime = currentTime;

      // 记录 FPS 历史
      this.fpsHistory.push(this.fps);
      if (this.fpsHistory.length > APP_CONFIG.performance.sampleWindowSize) {
        this.fpsHistory.shift();
      }

      // 更新性能等级
      this.updatePerformanceLevel();
    }

    this.animationId = requestAnimationFrame(() => this.monitor());
  }

  /**
   * 更新性能等级
   */
  updatePerformanceLevel() {
    const avgFps = this.getAverageFps();
    const thresholds = APP_CONFIG.performance.fpsThresholds;
    let newLevel;

    if (avgFps >= thresholds.high) {
      newLevel = 'high';
    } else if (avgFps >= thresholds.medium) {
      newLevel = 'medium';
    } else if (avgFps >= thresholds.low) {
      newLevel = 'low';
    } else {
      newLevel = 'minimal';
    }

    // 性能等级变化时触发回调
    if (newLevel !== this.performanceLevel) {
      const oldLevel = this.performanceLevel;
      this.performanceLevel = newLevel;

      Logger.info(`性能等级变化: ${oldLevel} -> ${newLevel} (FPS: ${avgFps})`);

      if (this.onPerformanceChange) {
        this.onPerformanceChange(newLevel, oldLevel);
      }
    }
  }

  /**
   * 获取平均 FPS
   * @returns {number}
   */
  getAverageFps() {
    if (this.fpsHistory.length === 0) return 60;

    const sum = this.fpsHistory.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.fpsHistory.length);
  }

  /**
   * 获取当前 FPS
   * @returns {number}
   */
  getCurrentFps() {
    return this.fps;
  }

  /**
   * 获取性能等级
   * @returns {string}
   */
  getPerformanceLevel() {
    return this.performanceLevel;
  }

  /**
   * 获取粒子数量乘数
   * @returns {number}
   */
  getParticleMultiplier() {
    return APP_CONFIG.performance.particleMultipliers[this.performanceLevel];
  }

  /**
   * 销毁监控器
   */
  destroy() {
    this.pause();
    this.fpsHistory = [];
    this.onPerformanceChange = null;
  }
}

// ========================================
// 应用主类
// ========================================

/**
 * 应用主类
 * 管理整个应用的生命周期
 */
class App {
  /**
   * 构造函数
   */
  constructor() {
    // 应用状态
    this.isInitialized = false;
    this.isRunning = false;

    // 模块实例
    this.particleSystem = null;
    this.animationManager = null;
    this.navigation = null;
    this.aiAssistant = null;
    this.chartManager = null;

    // 工具实例
    this.performanceMonitor = null;

    // 事件处理器引用（用于销毁）
    this.handleResize = null;
    this.handleVisibilityChange = null;
  }

  /**
   * 初始化应用
   * 按照优先级顺序初始化各模块
   */
  async init() {
    try {
      Logger.info(`${APP_CONFIG.name} v${APP_CONFIG.version} 开始初始化`);

      // 1. 初始化性能监控
      this.initPerformanceMonitor();

      // 2. 应用设备适配
      this.applyDeviceAdaptation();

      // 3. 初始化各功能模块
      await this.initModules();

      // 4. 绑定全局事件
      this.bindGlobalEvents();

      // 5. 标记初始化完成
      this.isInitialized = true;
      this.isRunning = true;

      Logger.info('应用初始化完成');

      // 6. 触发初始化完成事件
      this.dispatchReadyEvent();

    } catch (error) {
      this.handleInitError(error);
    }
  }

  /**
   * 初始化性能监控
   */
  initPerformanceMonitor() {
    this.performanceMonitor = new PerformanceMonitor();

    // 设置性能变化回调
    this.performanceMonitor.onPerformanceChange = (newLevel, oldLevel) => {
      this.handlePerformanceChange(newLevel, oldLevel);
    };

    // 启动监控
    this.performanceMonitor.start();

    Logger.info('性能监控初始化完成');
  }

  /**
   * 应用设备适配
   * 根据设备类型和用户偏好调整功能开关
   * 桌面端恢复默认功能开关，避免移动端禁用后切回桌面不恢复的棘轮问题
   */
  applyDeviceAdaptation() {
    const deviceType = DeviceDetector.getDeviceType();
    const isReducedMotion = DeviceDetector.prefersReducedMotion();

    Logger.info(`设备类型: ${deviceType}`);

    // 先恢复默认功能开关（桌面端完整功能）
    APP_CONFIG.features.particles = true;
    APP_CONFIG.features.mouseGlow = true;
    APP_CONFIG.features.noiseLayer = true;
    APP_CONFIG.features.animations = true;

    // 移动端适配：关闭性能消耗较大的效果
    if (deviceType === 'mobile') {
      APP_CONFIG.features.particles = false;
      APP_CONFIG.features.mouseGlow = false;
      APP_CONFIG.features.noiseLayer = false;
    }

    // 用户偏好减少动画：关闭所有动画效果（优先级最高）
    if (isReducedMotion) {
      APP_CONFIG.features.animations = false;
      APP_CONFIG.features.particles = false;
      APP_CONFIG.features.mouseGlow = false;

      Logger.info('用户偏好减少动画，已禁用动画效果');
    }
  }

  /**
   * 初始化各功能模块
   */
  async initModules() {
    // 初始化导航（最高优先级）
    this.initNavigation();

    // 初始化动画系统
    if (APP_CONFIG.features.animations) {
      this.initAnimations();
    }

    // 初始化图表
    if (APP_CONFIG.features.charts) {
      this.initCharts();
    }

    // 初始化粒子系统（最后初始化，性能消耗最大）
    if (APP_CONFIG.features.particles) {
      this.initParticles();
    }

    // 初始化 AI 助手
    if (APP_CONFIG.features.aiAssistant) {
      this.initAIAssistant();
    }

    // 初始化横向拖拽滚动（未来画布）
    initHorizontalDragScroll();
  }

  /**
   * 初始化导航模块
   */
  initNavigation() {
    try {
      // 销毁已有的导航实例，避免事件监听器重复绑定
      if (this.navigation) {
        this.navigation.destroy();
      }
      this.navigation = new Navigation();
      Logger.info('导航模块初始化完成');
    } catch (error) {
      Logger.error('导航模块初始化失败', error);
    }
  }

  /**
   * 初始化动画模块
   */
  initAnimations() {
    try {
      this.animationManager = new AnimationManager();
      this.animationManager.init();
      Logger.info('动画模块初始化完成');
    } catch (error) {
      Logger.error('动画模块初始化失败', error);
    }
  }

  /**
   * 初始化图表模块
   */
  initCharts() {
    try {
      this.chartManager = new ChartManager();
      this.chartManager.init();
      Logger.info('图表模块初始化完成');
    } catch (error) {
      Logger.error('图表模块初始化失败', error);
    }
  }

  /**
   * 初始化粒子系统
   */
  initParticles() {
    try {
      // 检查 Canvas 是否存在
      const canvas = document.getElementById('particles-s1');
      if (!canvas) {
        Logger.warn('粒子 Canvas 未找到，跳过初始化');
        return;
      }

      this.particleSystem = new ParticleSystem('particles-s1');
      Logger.info('粒子系统初始化完成');
    } catch (error) {
      Logger.error('粒子系统初始化失败', error);
    }
  }

  /**
   * 初始化 AI 助手
   */
  initAIAssistant() {
    try {
      this.aiAssistant = new AIAssistant();
      Logger.info('AI 助手初始化完成');
    } catch (error) {
      Logger.error('AI 助手初始化失败', error);
    }
  }

  /**
   * 绑定全局事件
   */
  bindGlobalEvents() {
    // 窗口大小变化
    this.handleResize = debounce(() => {
      this.onResize();
    }, 250);
    window.addEventListener('resize', this.handleResize);

    // 页面可见性变化
    this.handleVisibilityChange = () => {
      this.onVisibilityChange();
    };
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    Logger.info('全局事件绑定完成');
  }

  /**
   * 窗口大小变化处理
   */
  onResize() {
    const deviceType = DeviceDetector.getDeviceType();

    Logger.debug(`窗口大小变化: ${window.innerWidth}x${window.innerHeight} (${deviceType})`);

    // 记录旧的功能开关状态
    const prevFeatures = { ...APP_CONFIG.features };

    // 刷新动画触发器
    if (this.animationManager) {
      this.animationManager.refresh();
    }

    // 应用设备适配
    this.applyDeviceAdaptation();

    // 恢复之前被禁用但现已重新启用的模块
    if (APP_CONFIG.features.particles && !prevFeatures.particles && !this.particleSystem) {
      this.initParticles();
    }
    if (APP_CONFIG.features.charts && !prevFeatures.charts && !this.chartManager) {
      this.initCharts();
    }
    if (APP_CONFIG.features.animations && !prevFeatures.animations && !this.animationManager) {
      this.initAnimations();
    }

    // 如果粒子系统存在，恢复/暂停以匹配当前开关状态
    if (this.particleSystem) {
      if (APP_CONFIG.features.particles) {
        this.particleSystem.start();
      } else {
        this.particleSystem.pause();
      }
    }

    // 恢复/暂停噪点层和网格纹理
    const noiseLayer = document.querySelector('.noise-layer');
    const gridTexture = document.querySelector('.grid-texture');
    if (noiseLayer) noiseLayer.style.display = APP_CONFIG.features.noiseLayer ? '' : 'none';
    if (gridTexture) gridTexture.style.display = APP_CONFIG.features.gridTexture ? '' : 'none';
  }

  /**
   * 页面可见性变化处理
   * 页面不可见时暂停动画以节省性能
   */
  onVisibilityChange() {
    if (document.hidden) {
      // 页面不可见，暂停所有动画
      this.pauseAll();
      Logger.info('页面不可见，已暂停所有动画');
    } else {
      // 页面可见，恢复动画
      this.resumeAll();
      Logger.info('页面可见，已恢复所有动画');
    }
  }

  /**
   * 性能等级变化处理
   * @param {string} newLevel - 新的性能等级
   * @param {string} oldLevel - 旧的性能等级
   */
  handlePerformanceChange(newLevel, oldLevel) {
    const multiplier = this.performanceMonitor?.getParticleMultiplier();
    if (multiplier == null) return;

    // 调整粒子数量
    if (this.particleSystem) {
      this.particleSystem.adjustParticleCount(multiplier);
      Logger.info(`粒子数量已调整: ${Math.round(multiplier * 100)}%`);
    }

    // 根据性能等级调整功能
    switch (newLevel) {
      case 'minimal':
        // 最低性能：关闭所有装饰效果
        this.disableDecorativeEffects();
        break;
      case 'low':
        // 低性能：减少装饰效果
        this.reduceDecorativeEffects();
        break;
      case 'medium':
      case 'high':
        // 中高性能：保持正常效果
        break;
    }
  }

  /**
   * 禁用装饰效果
   */
  disableDecorativeEffects() {
    // 隐藏噪点层
    const noiseLayer = document.querySelector('.noise-layer');
    if (noiseLayer) {
      noiseLayer.style.display = 'none';
    }

    // 隐藏网格纹理
    const gridTexture = document.querySelector('.grid-texture');
    if (gridTexture) {
      gridTexture.style.display = 'none';
    }

    // 暂停图表动画
    if (this.chartManager) {
      this.chartManager.pauseAll();
    }

    Logger.info('已禁用装饰效果');
  }

  /**
   * 减少装饰效果
   */
  reduceDecorativeEffects() {
    // 降低噪点层透明度
    const noiseLayer = document.querySelector('.noise-layer');
    if (noiseLayer) {
      noiseLayer.style.opacity = '0.01';
    }

    Logger.info('已减少装饰效果');
  }

  /**
   * 暂停所有动画
   */
  pauseAll() {
    if (this.particleSystem) {
      this.particleSystem.pause();
    }

    if (this.chartManager) {
      this.chartManager.pauseAll();
    }

    if (this.performanceMonitor) {
      this.performanceMonitor.pause();
    }
  }

  /**
   * 恢复所有动画
   */
  resumeAll() {
    if (this.particleSystem) {
      this.particleSystem.start();
    }

    if (this.chartManager) {
      this.chartManager.resumeAll();
    }

    if (this.performanceMonitor) {
      this.performanceMonitor.resume();
    }
  }

  /**
   * 处理初始化错误
   * @param {Error} error - 错误对象
   */
  handleInitError(error) {
    Logger.error('应用初始化失败', error);

    // 尝试降级初始化
    this.fallbackInit();
  }

  /**
   * 降级初始化
   * 当主要初始化失败时，尝试最小化初始化
   */
  fallbackInit() {
    Logger.warn('执行降级初始化');

    try {
      // 仅初始化导航
      this.initNavigation();

      // 禁用所有装饰效果
      APP_CONFIG.features.particles = false;
      APP_CONFIG.features.animations = false;
      APP_CONFIG.features.charts = false;
      APP_CONFIG.features.mouseGlow = false;
      APP_CONFIG.features.noiseLayer = false;

      this.isInitialized = true;
      this.isRunning = true;

      Logger.info('降级初始化完成');
    } catch (error) {
      Logger.error('降级初始化也失败了', error);
    }
  }

  /**
   * 触发应用就绪事件
   */
  dispatchReadyEvent() {
    const event = new CustomEvent('app:ready', {
      detail: {
        name: APP_CONFIG.name,
        version: APP_CONFIG.version,
        timestamp: Date.now()
      }
    });

    document.dispatchEvent(event);
  }

  /**
   * 获取应用状态
   * @returns {Object} 应用状态对象
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      isRunning: this.isRunning,
      performanceLevel: this.performanceMonitor?.getPerformanceLevel() || 'unknown',
      currentFps: this.performanceMonitor?.getCurrentFps() || 0,
      deviceType: DeviceDetector.getDeviceType(),
      features: { ...APP_CONFIG.features }
    };
  }

  /**
   * 销毁应用
   * 清理所有资源和事件监听器
   */
  destroy() {
    Logger.info('开始销毁应用');

    // 暂停所有动画
    this.pauseAll();

    // 销毁各模块
    if (this.particleSystem) {
      this.particleSystem.destroy();
      this.particleSystem = null;
    }

    if (this.animationManager) {
      this.animationManager.destroy();
      this.animationManager = null;
    }

    if (this.navigation) {
      this.navigation.destroy();
      this.navigation = null;
    }

    if (this.aiAssistant) {
      this.aiAssistant.destroy();
      this.aiAssistant = null;
    }

    if (this.chartManager) {
      this.chartManager.destroyAll();
      this.chartManager = null;
    }

    if (this.performanceMonitor) {
      this.performanceMonitor.destroy();
      this.performanceMonitor = null;
    }

    // 移除全局事件监听器
    if (this.handleResize) {
      window.removeEventListener('resize', this.handleResize);
      this.handleResize = null;
    }

    if (this.handleVisibilityChange) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.handleVisibilityChange = null;
    }

    // 更新状态
    this.isInitialized = false;
    this.isRunning = false;

    Logger.info('应用已销毁');
  }
}

// ========================================
// 应用启动
// ========================================

/**
 * 创建应用实例
 */
const app = new App();

/**
 * DOMContentLoaded 事件处理
 * 等待 DOM 加载完成后初始化应用
 */
document.addEventListener('DOMContentLoaded', () => {
  Logger.info('DOM 加载完成，开始初始化应用');

  // 初始化应用
  app.init();
});

/**
 * 页面卸载前清理资源
 */
window.addEventListener('beforeunload', () => {
  Logger.info('页面即将卸载，清理资源');

  // 销毁应用
  app.destroy();
});

// ========================================
// 全局导出
// ========================================

// 将应用实例挂载到 window，方便调试
if (typeof window !== 'undefined') {
  window.app = app;
  window.APP_CONFIG = APP_CONFIG;
  window.Logger = Logger;
  window.DeviceDetector = DeviceDetector;
}

// ES Module 导出
export {
  app,
  App,
  APP_CONFIG,
  Logger,
  DeviceDetector,
  PerformanceMonitor
};

// 默认导出
export default app;
