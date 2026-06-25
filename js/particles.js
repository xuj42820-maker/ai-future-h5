/**
 * 智启未来 — 粒子系统
 * 三层粒子架构：背景层、焦点层、交互层
 * 使用 Canvas 2D 实现高性能渲染
 *
 * 性能优化：
 * - Spatial Grid 加速粒子连线（O(n²) → O(n·k)）
 * - 鼠标光晕渐变缓存
 * - Resize 防抖
 * - 可见性暂停：标签页切换 / 页面不可见 / 容器离开视口时自动暂停渲染
 */

// ========================================
// 导入共享工具函数
// ========================================
import { random, randomChoice, distance, lerp, clamp, debounce } from './utils.js';

// ========================================
// 配置常量
// ========================================
const PARTICLE_CONFIG = {
  // 背景粒子配置
  background: {
    count: 80,                    // 粒子数量
    size: { min: 0.5, max: 3 },   // 粒子大小范围
    opacity: { min: 0.2, max: 0.6 }, // 透明度范围
    speed: { min: 0.1, max: 0.3 },   // 移动速度范围
    colors: ['#5B8CFF', '#8B5CF6', '#00D4FF'], // 颜色数组
    connectDistance: 120,          // 连线距离阈值
    connectOpacity: 0.15          // 连线透明度
  },

  // 焦点粒子配置
  focus: {
    count: 30,                    // 粒子数量
    size: { min: 2, max: 4 },     // 粒子大小范围
    opacity: { min: 0.4, max: 0.8 }, // 透明度范围
    speed: { min: 0.5, max: 1.5 },   // 移动速度范围
    colors: ['#00D4FF', '#5B8CFF'],   // 颜色数组
    trailLength: 8,               // 拖尾长度
    trailOpacity: 0.3             // 拖尾透明度
  },

  // 鼠标交互配置
  mouse: {
    radius: 150,                  // 交互半径
    force: 0.5,                   // 排斥力强度
    glowSize: 300,                // 光晕大小
    glowOpacity: 0.15,            // 光晕透明度
    glowColor: '#5B8CFF',         // 光晕颜色
    smoothFactor: 0.1             // 平滑跟随系数
  }
};

// ========================================
// 空间网格（Spatial Hash Grid）
// ========================================

/**
 * 空间网格加速器
 * 将空间划分为固定大小的网格，每个粒子只与同格及相邻格的粒子做连线检测
 * 将连线检测从 O(n²) 降低到 O(n·k)，k 为平均邻居数
 *
 * 原理：
 * - 网格单元尺寸 = 连线距离阈值（connectDistance）
 * - 每帧将粒子按坐标分配到对应网格单元
 * - 连线检测时，每个粒子只遍历自身所在格 + 周围8格的粒子
 * - 用距离阈值做二次确认（因为网格内粒子可能在格子对角，实际距离仍可能超阈值）
 */
class SpatialGrid {
  /**
   * @param {number} cellSize - 网格单元尺寸，应 >= 连线距离阈值
   */
  constructor(cellSize) {
    this.cellSize = cellSize;
    // 用 Map 存储，key 为 "col|row" 字符串，value 为粒子数组
    this.cells = new Map();
  }

  /**
   * 清空所有网格单元（每帧重用前调用）
   */
  clear() {
    this.cells.clear();
  }

  /**
   * 获取粒子所在的网格坐标
   * @param {Object} particle - 粒子对象 {x, y}
   * @returns {string} 网格键 "col|row"
   */
  getKey(particle) {
    const col = Math.floor(particle.x / this.cellSize);
    const row = Math.floor(particle.y / this.cellSize);
    return col + '|' + row;
  }

  /**
   * 将粒子插入网格
   * @param {Object} particle - 粒子对象
   */
  insert(particle) {
    const key = this.getKey(particle);
    let cell = this.cells.get(key);
    if (!cell) {
      cell = [];
      this.cells.set(key, cell);
    }
    cell.push(particle);
  }

  /**
   * 将粒子数组批量插入网格
   * @param {Array} particles - 粒子数组
   */
  insertAll(particles) {
    for (let i = 0; i < particles.length; i++) {
      this.insert(particles[i]);
    }
  }

  /**
   * 查询与给定粒子可能产生连线的所有候选粒子
   * 遍历粒子所在格 + 周围8格
   * @param {Object} particle - 查询粒子
   * @returns {Array} 候选粒子数组
   */
  query(particle) {
    const col = Math.floor(particle.x / this.cellSize);
    const row = Math.floor(particle.y / this.cellSize);
    const results = [];

    // 遍历 3×3 邻域
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const key = (col + dc) + '|' + (row + dr);
        const cell = this.cells.get(key);
        if (cell) {
          for (let i = 0; i < cell.length; i++) {
            results.push(cell[i]);
          }
        }
      }
    }
    return results;
  }
}

// ========================================
// 粒子基类
// ========================================

/**
 * 粒子基类
 * 提供粒子的基本属性和方法
 */
class Particle {
  /**
   * @param {HTMLCanvasElement} canvas - Canvas元素
   * @param {Object} config - 粒子配置
   */
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.x = 0;
    this.y = 0;
    this.vx = 0;  // x轴速度
    this.vy = 0;  // y轴速度
    this.size = 0;
    this.opacity = 0;
    this.color = '';
    this.init();
  }

  /**
   * 初始化粒子属性
   * 使用 config 中的逻辑尺寸（CSS 像素），而非 canvas.width/height（DPR 缩放后的物理像素）
   * 因为画布上下文已通过 ctx.scale(dpr, dpr) 映射，坐标应使用逻辑尺寸
   */
  init() {
    const w = this.config.logicalWidth || this.canvas.width;
    const h = this.config.logicalHeight || this.canvas.height;
    this.x = random(0, w);
    this.y = random(0, h);
    this.size = random(this.config.size.min, this.config.size.max);
    this.opacity = random(this.config.opacity.min, this.config.opacity.max);
    this.color = randomChoice(this.config.colors);
  }

  /**
   * 边界检测与处理
   * 粒子到达边界时反弹
   * 使用逻辑尺寸（CSS 像素）而非 canvas 物理尺寸
   */
  checkBounds() {
    const w = this.config.logicalWidth || this.canvas.width;
    const h = this.config.logicalHeight || this.canvas.height;
    // 左右边界
    if (this.x < 0 || this.x > w) {
      this.vx *= -1;
      this.x = clamp(this.x, 0, w);
    }
    // 上下边界
    if (this.y < 0 || this.y > h) {
      this.vy *= -1;
      this.y = clamp(this.y, 0, h);
    }
  }

  /**
   * 更新粒子状态（由子类实现）
   * @param {Object} mouse - 鼠标位置 {x, y}
   * @param {number} deltaTime - 帧间隔时间
   */
  update(mouse, deltaTime) {
    // 由子类实现
  }

  /**
   * 绘制粒子（由子类实现）
   * @param {CanvasRenderingContext2D} ctx - Canvas上下文
   */
  draw(ctx) {
    // 由子类实现
  }
}

// ========================================
// 背景粒子类
// ========================================

/**
 * 背景粒子
 * 实现缓慢漂移和粒子间连线效果
 */
class BackgroundParticle extends Particle {
  constructor(canvas, config) {
    super(canvas, config);
    this.initVelocity();
  }

  /**
   * 初始化速度
   */
  initVelocity() {
    const speed = random(this.config.speed.min, this.config.speed.max);
    const angle = random(0, Math.PI * 2);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  /**
   * 更新粒子位置
   * @param {Object} mouse - 鼠标位置
   * @param {number} deltaTime - 帧间隔
   */
  update(mouse, deltaTime) {
    // 更新位置
    this.x += this.vx;
    this.y += this.vy;

    // 边界检测
    this.checkBounds();
  }

  /**
   * 绘制背景粒子
   * @param {CanvasRenderingContext2D} ctx - Canvas上下文
   */
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ========================================
// 焦点粒子类
// ========================================

/**
 * 焦点粒子
 * 实现快速移动和拖尾效果
 */
class FocusParticle extends Particle {
  constructor(canvas, config) {
    super(canvas, config);
    this.initVelocity();
    this.trail = []; // 拖尾位置记录
  }

  /**
   * 初始化速度
   */
  initVelocity() {
    const speed = random(this.config.speed.min, this.config.speed.max);
    const angle = random(0, Math.PI * 2);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  /**
   * 更新粒子位置
   * @param {Object} mouse - 鼠标位置
   * @param {number} deltaTime - 帧间隔
   */
  update(mouse, deltaTime) {
    // 记录拖尾位置
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > this.config.trailLength) {
      this.trail.shift();
    }

    // 更新位置
    this.x += this.vx;
    this.y += this.vy;

    // 边界检测
    this.checkBounds();
  }

  /**
   * 绘制焦点粒子及其拖尾
   * @param {CanvasRenderingContext2D} ctx - Canvas上下文
   */
  draw(ctx) {
    // 绘制拖尾
    if (this.trail.length > 1) {
      ctx.save();
      for (let i = 0; i < this.trail.length; i++) {
        const point = this.trail[i];
        const progress = i / this.trail.length;
        const opacity = progress * this.config.trailOpacity;
        const size = this.size * progress;

        ctx.globalAlpha = opacity;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 绘制主粒子
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();

    // 添加发光效果
    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.size * 2;
    ctx.fill();
    ctx.restore();
  }
}

// ========================================
// 粒子系统管理器
// ========================================

/**
 * 粒子系统管理器
 * 管理三层粒子的创建、更新和渲染
 */
class ParticleSystem {
  /**
   * @param {string} canvasId - Canvas元素ID
   */
  constructor(canvasId) {
    // 获取Canvas元素
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) {
      console.error(`Canvas元素 #${canvasId} 未找到`);
      return;
    }

    // 获取2D上下文
    this.ctx = this.canvas.getContext('2d');

    // 粒子数组
    this.backgroundParticles = [];
    this.focusParticles = [];

    // 鼠标状态
    this.mouse = {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      isMoving: false
    };

    // 动画状态
    this.isRunning = false;
    this.animationId = null;
    this.lastTime = 0;

    // 性能监控
    this.fps = 60;
    this.frameCount = 0;
    this.fpsTimer = 0;

    // 空间网格（用于加速粒子连线）
    this.spatialGrid = new SpatialGrid(PARTICLE_CONFIG.background.connectDistance);

    // 鼠标光晕渐变缓存
    this._cachedGlowGradient = null;
    this._cachedGlowKey = '';

    // Resize 防抖定时器
    this._resizeTimer = null;

    // 可见性状态（两个条件都为 true 时才渲染）
    this._tabVisible = !document.hidden;     // 标签页是否激活
    this._inViewport = true;                 // Canvas 是否在视口内
    this._visibilityObserver = null;         // IntersectionObserver 实例
    this._boundOnVisibilityChange = null;    // visibilitychange 回调引用

    // 初始化
    this.init();
  }

  /**
   * 初始化粒子系统
   */
  init() {
    // 设置Canvas尺寸
    this.resize();

    // 创建粒子
    this.createParticles();

    // 绑定事件
    this.bindEvents();

    // 启动动画循环
    this.start();
  }

  /**
   * 设置Canvas尺寸
   * 处理设备像素比，保证清晰度
   */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();

    // 设置Canvas实际尺寸
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;

    // 重置 transform 后再缩放，避免多次 resize 导致 scale 累积
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);

    // 存储逻辑尺寸
    this.width = rect.width;
    this.height = rect.height;

    // 尺寸变化后清除光晕渐变缓存
    this._cachedGlowGradient = null;
  }

  /**
   * 创建所有粒子
   * 将逻辑尺寸注入配置，使粒子坐标使用 CSS 像素而非 DPR 缩放后的物理像素
   */
  createParticles() {
    // 注入逻辑尺寸到配置对象
    const bgConfig = { ...PARTICLE_CONFIG.background, logicalWidth: this.width, logicalHeight: this.height };
    const focusConfig = { ...PARTICLE_CONFIG.focus, logicalWidth: this.width, logicalHeight: this.height };

    // 创建背景粒子
    this.backgroundParticles = [];
    for (let i = 0; i < PARTICLE_CONFIG.background.count; i++) {
      this.backgroundParticles.push(
        new BackgroundParticle(this.canvas, bgConfig)
      );
    }

    // 创建焦点粒子
    this.focusParticles = [];
    for (let i = 0; i < PARTICLE_CONFIG.focus.count; i++) {
      this.focusParticles.push(
        new FocusParticle(this.canvas, focusConfig)
      );
    }
  }

  /**
   * 绑定事件监听器
   * resize 使用防抖，避免移动端地址栏收起/展开时频繁重建粒子
   * 所有监听器保存引用，确保 destroy 时可正确移除
   */
  bindEvents() {
    // 窗口大小变化（防抖 200ms）
    this._debouncedResize = debounce(() => {
      this.resize();
      this.createParticles();
    }, 200);
    window.addEventListener('resize', this._debouncedResize);

    // 鼠标移动
    this._onMouseMove = (e) => {
      this.mouse.targetX = e.clientX;
      this.mouse.targetY = e.clientY;
      this.mouse.isMoving = true;
    };
    window.addEventListener('mousemove', this._onMouseMove);

    // 鼠标离开
    this._onMouseLeave = () => {
      this.mouse.isMoving = false;
    };
    window.addEventListener('mouseleave', this._onMouseLeave);

    // 触摸事件（移动端）
    this._onTouchMove = (e) => {
      if (e.touches.length > 0) {
        this.mouse.targetX = e.touches[0].clientX;
        this.mouse.targetY = e.touches[0].clientY;
        this.mouse.isMoving = true;
      }
    };
    window.addEventListener('touchmove', this._onTouchMove, { passive: true });

    this._onTouchEnd = () => {
      this.mouse.isMoving = false;
    };
    window.addEventListener('touchend', this._onTouchEnd);

    // 标签页可见性
    this._bindVisibility();

    // 视口交叉检测
    this._bindIntersectionObserver();
  }

  /**
   * 绑定 document.visibilitychange
   * 切换浏览器标签页或最小化窗口时暂停渲染
   */
  _bindVisibility() {
    this._boundOnVisibilityChange = () => {
      this._tabVisible = !document.hidden;
      this._syncVisibility();
    };
    document.addEventListener('visibilitychange', this._boundOnVisibilityChange);
  }

  /**
   * 绑定 IntersectionObserver
   * Canvas 容器离开视口时暂停渲染，进入视口时恢复
   * threshold 设为 0：任意像素可见即算进入，完全不可见即算离开
   */
  _bindIntersectionObserver() {
    this._visibilityObserver = new IntersectionObserver(
      (entries) => {
        // entries 只包含发生变化的目标，取第一个即可
        this._inViewport = entries[0].isIntersecting;
        this._syncVisibility();
      },
      { threshold: 0 }
    );
    this._visibilityObserver.observe(this.canvas);
  }

  /**
   * 统一协调可见性状态
   * 两个条件（标签页激活 AND 容器在视口内）都满足时才渲染
   */
  _syncVisibility() {
    const shouldBeRunning = this._tabVisible && this._inViewport;

    if (shouldBeRunning && !this.isRunning) {
      // 恢复：重置 lastTime 避免跳帧
      this.lastTime = performance.now();
      this.start();
    } else if (!shouldBeRunning && this.isRunning) {
      this.pause();
    }
  }

  /**
   * 启动动画循环
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.animate();
  }

  /**
   * 暂停动画循环
   */
  pause() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * 动画主循环
   */
  animate() {
    if (!this.isRunning) return;

    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastTime;
    this.lastTime = currentTime;

    // 更新FPS计数器
    this.updateFPS(currentTime);

    // 更新鼠标位置（平滑跟随）
    this.updateMousePosition();

    // 清除画布
    this.ctx.clearRect(0, 0, this.width, this.height);

    // 更新和绘制背景粒子
    this.updateAndDrawBackgroundParticles(deltaTime);

    // 更新和绘制焦点粒子
    this.updateAndDrawFocusParticles(deltaTime);

    // 绘制鼠标光晕
    this.drawMouseGlow();

    // 绘制背景粒子连线（使用空间网格加速）
    this.drawBackgroundConnections();

    // 请求下一帧
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  /**
   * 更新FPS计数器
   * @param {number} currentTime - 当前时间
   */
  updateFPS(currentTime) {
    this.frameCount++;
    if (currentTime - this.fpsTimer >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsTimer = currentTime;
    }
  }

  /**
   * 更新鼠标位置
   * 使用线性插值实现平滑跟随
   */
  updateMousePosition() {
    const smoothFactor = PARTICLE_CONFIG.mouse.smoothFactor;
    this.mouse.x = lerp(this.mouse.x, this.mouse.targetX, smoothFactor);
    this.mouse.y = lerp(this.mouse.y, this.mouse.targetY, smoothFactor);
  }

  /**
   * 更新和绘制背景粒子
   * @param {number} deltaTime - 帧间隔
   */
  updateAndDrawBackgroundParticles(deltaTime) {
    this.backgroundParticles.forEach(particle => {
      // 应用鼠标排斥力
      if (this.mouse.isMoving) {
        this.applyMouseRepulsion(particle);
      }

      particle.update(this.mouse, deltaTime);
      particle.draw(this.ctx);
    });
  }

  /**
   * 更新和绘制焦点粒子
   * @param {number} deltaTime - 帧间隔
   */
  updateAndDrawFocusParticles(deltaTime) {
    this.focusParticles.forEach(particle => {
      // 应用鼠标吸引力
      if (this.mouse.isMoving) {
        this.applyMouseAttraction(particle);
      }

      particle.update(this.mouse, deltaTime);
      particle.draw(this.ctx);
    });
  }

  /**
   * 应用鼠标排斥力
   * 背景粒子被鼠标推开
   * @param {Particle} particle - 粒子对象
   */
  applyMouseRepulsion(particle) {
    const dx = particle.x - this.mouse.x;
    const dy = particle.y - this.mouse.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = PARTICLE_CONFIG.mouse.radius;

    if (dist < radius) {
      const force = (1 - dist / radius) * PARTICLE_CONFIG.mouse.force;
      const angle = Math.atan2(dy, dx);
      particle.vx += Math.cos(angle) * force;
      particle.vy += Math.sin(angle) * force;

      // 限制速度
      const speed = Math.sqrt(particle.vx * particle.vx + particle.vy * particle.vy);
      const maxSpeed = 2;
      if (speed > maxSpeed) {
        particle.vx = (particle.vx / speed) * maxSpeed;
        particle.vy = (particle.vy / speed) * maxSpeed;
      }
    }
  }

  /**
   * 应用鼠标吸引力
   * 焦点粒子被鼠标吸引
   * @param {Particle} particle - 粒子对象
   */
  applyMouseAttraction(particle) {
    const dx = this.mouse.x - particle.x;
    const dy = this.mouse.y - particle.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const radius = PARTICLE_CONFIG.mouse.radius * 2;

    if (dist < radius) {
      const force = (1 - dist / radius) * 0.02;
      particle.vx += dx * force;
      particle.vy += dy * force;

      // 限制速度
      const speed = Math.sqrt(particle.vx * particle.vx + particle.vy * particle.vy);
      const maxSpeed = 3;
      if (speed > maxSpeed) {
        particle.vx = (particle.vx / speed) * maxSpeed;
        particle.vy = (particle.vy / speed) * maxSpeed;
      }
    }
  }

  /**
   * 绘制背景粒子连线
   *
   * 优化方案：Spatial Grid（空间网格）
   *
   * 原方案：双重嵌套遍历所有粒子对，O(n²)
   *   80 个粒子 → 每帧 3160 次距离计算
   *
   * 优化后：先按网格分桶，每个粒子只检测相邻 9 格内的候选粒子
   *   80 个粒子均匀分布时，每格约 1-2 个粒子
   *   每个粒子最多检测 ~9 格 × ~2 个 = ~18 个候选
   *   总计约 80 × 18 / 2 = ~720 次距离计算
   *   实际因网格稀疏，远小于此值
   *
   * 去重策略：只处理 j > i 的粒子对，天然避免重复
   * 空间网格查询结果中用粒子索引过滤掉 j <= i 的候选
   */
  drawBackgroundConnections() {
    const particles = this.backgroundParticles;
    const n = particles.length;
    const connectDistance = PARTICLE_CONFIG.background.connectDistance;
    const connectDistanceSq = connectDistance * connectDistance; // 用平方比较，省去 sqrt
    const connectOpacity = PARTICLE_CONFIG.background.connectOpacity;
    const connectColor = PARTICLE_CONFIG.background.colors[0];

    // 清空并重新填充空间网格，使用 Map 存储粒子索引（避免污染粒子对象）
    this.spatialGrid.clear();
    const particleIndexMap = new Map();
    for (let i = 0; i < n; i++) {
      particleIndexMap.set(particles[i], i);
      this.spatialGrid.insert(particles[i]);
    }

    this.ctx.save();
    this.ctx.strokeStyle = connectColor;
    this.ctx.lineWidth = 0.5;

    for (let i = 0; i < n; i++) {
      const p1 = particles[i];
      const candidates = this.spatialGrid.query(p1);

      for (let c = 0; c < candidates.length; c++) {
        const p2 = candidates[c];

        // 跳过自身 & 跳过已处理的对（只处理 j > i）
        if (particleIndexMap.get(p2) <= i) continue;

        // 平方距离比较（省去 Math.sqrt）
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < connectDistanceSq) {
          // 用实际距离计算透明度（只对命中的对做一次 sqrt）
          const dist = Math.sqrt(distSq);
          const opacity = (1 - dist / connectDistance) * connectOpacity;

          this.ctx.globalAlpha = opacity;
          this.ctx.beginPath();
          this.ctx.moveTo(p1.x, p1.y);
          this.ctx.lineTo(p2.x, p2.y);
          this.ctx.stroke();
        }
      }
    }

    this.ctx.restore();
  }

  /**
   * 绘制鼠标光晕
   * 渐变对象在鼠标位置未大幅变化时复用缓存，减少 GC 压力
   */
  drawMouseGlow() {
    if (!this.mouse.isMoving) return;

    const config = PARTICLE_CONFIG.mouse;

    // 按像素对齐缓存 key（取整避免浮点抖动导致频繁重建）
    const mx = Math.round(this.mouse.x);
    const my = Math.round(this.mouse.y);
    const glowKey = mx + '|' + my;

    // 仅当鼠标位置明显变化时重建渐变
    if (glowKey !== this._cachedGlowKey) {
      const gradient = this.ctx.createRadialGradient(
        mx, my, 0,
        mx, my, config.glowSize
      );
      gradient.addColorStop(0, this.hexToRgba(config.glowColor, config.glowOpacity));
      gradient.addColorStop(1, this.hexToRgba(config.glowColor, 0));
      this._cachedGlowGradient = gradient;
      this._cachedGlowKey = glowKey;
    }

    this.ctx.save();
    this.ctx.fillStyle = this._cachedGlowGradient;
    this.ctx.beginPath();
    this.ctx.arc(mx, my, config.glowSize, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }

  /**
   * 将十六进制颜色转换为RGBA
   * @param {string} hex - 十六进制颜色
   * @param {number} alpha - 透明度
   * @returns {string} RGBA颜色字符串
   */
  hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /**
   * 获取当前FPS
   * @returns {number} FPS值
   */
  getFPS() {
    return this.fps;
  }

  /**
   * 根据性能调整粒子数量
   * @param {number} multiplier - 粒子数量乘数
   */
  adjustParticleCount(multiplier) {
    const targetBgCount = Math.floor(PARTICLE_CONFIG.background.count * multiplier);
    const targetFocusCount = Math.floor(PARTICLE_CONFIG.focus.count * multiplier);

    // 注入逻辑尺寸到配置对象（与 createParticles 保持一致）
    const bgConfig = { ...PARTICLE_CONFIG.background, logicalWidth: this.width, logicalHeight: this.height };
    const focusConfig = { ...PARTICLE_CONFIG.focus, logicalWidth: this.width, logicalHeight: this.height };

    // 调整背景粒子数量
    while (this.backgroundParticles.length > targetBgCount) {
      this.backgroundParticles.pop();
    }
    while (this.backgroundParticles.length < targetBgCount) {
      this.backgroundParticles.push(
        new BackgroundParticle(this.canvas, bgConfig)
      );
    }

    // 调整焦点粒子数量
    while (this.focusParticles.length > targetFocusCount) {
      this.focusParticles.pop();
    }
    while (this.focusParticles.length < targetFocusCount) {
      this.focusParticles.push(
        new FocusParticle(this.canvas, focusConfig)
      );
    }
  }

  /**
   * 销毁粒子系统
   * 清理所有资源、事件监听器和观察者
   */
  destroy() {
    this.pause();

    // 断开 IntersectionObserver
    if (this._visibilityObserver) {
      this._visibilityObserver.disconnect();
      this._visibilityObserver = null;
    }

    // 移除 visibilitychange 监听器
    if (this._boundOnVisibilityChange) {
      document.removeEventListener('visibilitychange', this._boundOnVisibilityChange);
      this._boundOnVisibilityChange = null;
    }

    // 移除窗口事件监听器
    if (this._debouncedResize) {
      window.removeEventListener('resize', this._debouncedResize);
      this._debouncedResize = null;
    }
    if (this._onMouseMove) {
      window.removeEventListener('mousemove', this._onMouseMove);
      this._onMouseMove = null;
    }
    if (this._onMouseLeave) {
      window.removeEventListener('mouseleave', this._onMouseLeave);
      this._onMouseLeave = null;
    }
    if (this._onTouchMove) {
      window.removeEventListener('touchmove', this._onTouchMove);
      this._onTouchMove = null;
    }
    if (this._onTouchEnd) {
      window.removeEventListener('touchend', this._onTouchEnd);
      this._onTouchEnd = null;
    }

    this.backgroundParticles = [];
    this.focusParticles = [];
    this.ctx.clearRect(0, 0, this.width, this.height);
    this._cachedGlowGradient = null;
  }
}

// ========================================
// 导出
// ========================================

// 导出粒子系统类
export { ParticleSystem, PARTICLE_CONFIG };

// 如果在浏览器环境中，也将其挂载到window对象
if (typeof window !== 'undefined') {
  window.ParticleSystem = ParticleSystem;
  window.PARTICLE_CONFIG = PARTICLE_CONFIG;
}
