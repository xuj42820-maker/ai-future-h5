/**
 * 智启未来 — 图表模块
 * 实现 SVG 和 Canvas 图表的绘制和动画
 * 包含：折线图、柱状图、环形图、心率波形、交通流、学习路径
 */

// ========================================
// 导入共享工具函数
// ========================================
import { random } from './utils.js';

// ========================================
// 配置常量
// ========================================

/**
 * 图表配置
 */
const CHART_CONFIG = {
  // 颜色 — 与 CSS 变量保持一致
  colors: {
    primary: '#4A7AE8',
    secondary: '#6B5CE6',
    accent: '#38BDF8',
    text: '#94A3B8',
    grid: '#1E293B'
  },

  // 动画时长
  animation: {
    duration: 2000,
    delay: 100
  }
};

// 实例计数器，用于生成唯一的 SVG 渐变 ID
let _lineChartInstanceCount = 0;
let _barChartInstanceCount = 0;

// ========================================
// SVG 工具函数
// ========================================

/**
 * 创建 SVG 元素
 * @param {string} tag - 标签名
 * @param {Object} attrs - 属性对象
 * @returns {SVGElement} SVG元素
 */
function createSVGElement(tag, attrs = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);

  Object.entries(attrs).forEach(([key, value]) => {
    element.setAttribute(key, value);
  });

  return element;
}

/**
 * 获取路径长度
 * @param {SVGPathElement} path - SVG路径元素
 * @returns {number} 路径长度
 */
function getPathLength(path) {
  return path.getTotalLength();
}

/**
 * 创建平滑曲线路径
 * @param {Array} points - 点数组 [{x, y}, ...]
 * @returns {string} 路径数据
 */
function createSmoothPath(points) {
  if (points.length < 2) return '';

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1] || curr;

    // 计算控制点
    const cp1x = prev.x + (curr.x - prev.x) / 3;
    const cp1y = prev.y + (curr.y - prev.y) / 3;
    const cp2x = curr.x - (next.x - prev.x) / 6;
    const cp2y = curr.y - (next.y - prev.y) / 6;

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
  }

  return path;
}

// ========================================
// 折线图
// ========================================

/**
 * 折线图类
 * 用于绘制 SVG 折线图
 */
class LineChart {
  /**
   * @param {string} selector - 容器选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.container = document.querySelector(selector);
    if (!this.container) return;

    this.options = {
      width: 600,
      height: 300,
      padding: { top: 20, right: 20, bottom: 40, left: 60 },
      color: CHART_CONFIG.colors.primary,
      showDots: true,
      showArea: true,
      ...options
    };

    this.data = options.data || [];
    this.svg = null;
    this._gsapAnimations = [];  // 存储 GSAP 动画引用，用于 pause/resume
    this._instanceId = _lineChartInstanceCount++;  // 唯一实例 ID

    this.init();
  }

  /**
   * 初始化图表
   */
  init() {
    if (!this.container || this.data.length === 0) return;

    // 创建 SVG
    this.svg = createSVGElement('svg', {
      viewBox: `0 0 ${this.options.width} ${this.options.height}`,
      class: 'chart-svg'
    });

    this.container.innerHTML = '';
    this.container.appendChild(this.svg);

    // 计算比例
    this.calculateScale();

    // 绘制图表
    this.drawGrid();
    this.drawLine();
    this.drawDots();
    this.drawLabels();
  }

  /**
   * 计算比例尺
   * 当所有数据点的 x 或 y 值相同时，使用 1 作为分母避免除以零产生 NaN
   */
  calculateScale() {
    const { width, height, padding } = this.options;
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const xValues = this.data.map(d => d.x);
    const yValues = this.data.map(d => d.y);

    const xMin = Math.min(...xValues);
    const xMax = Math.max(...xValues);
    const yMin = Math.min(...yValues);
    const yMax = Math.max(...yValues);

    const xRange = xMax - xMin || 1;
    const yRange = yMax - yMin || 1;

    this.scale = {
      x: (value) => padding.left + ((value - xMin) / xRange) * chartWidth,
      y: (value) => height - padding.bottom - ((value - yMin) / yRange) * chartHeight
    };
  }

  /**
   * 绘制网格
   */
  drawGrid() {
    const { width, height, padding } = this.options;
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // 水平网格线
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;
      const line = createSVGElement('line', {
        x1: padding.left,
        y1: y,
        x2: width - padding.right,
        y2: y,
        stroke: CHART_CONFIG.colors.grid,
        'stroke-width': 1,
        'stroke-dasharray': '4 4'
      });
      this.svg.appendChild(line);
    }
  }

  /**
   * 绘制折线
   */
  drawLine() {
    const points = this.data.map(d => ({
      x: this.scale.x(d.x),
      y: this.scale.y(d.y)
    }));

    // 创建路径
    const pathData = createSmoothPath(points);
    const path = createSVGElement('path', {
      d: pathData,
      fill: 'none',
      stroke: this.options.color,
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    });

    this.svg.appendChild(path);

    // 绘制动画
    const length = getPathLength(path);
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = length;

    // 使用 GSAP 动画
    if (typeof gsap !== 'undefined') {
      const tween = gsap.to(path, {
        strokeDashoffset: 0,
        duration: CHART_CONFIG.animation.duration / 1000,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: this.container,
          start: 'top 80%',
          toggleActions: 'play none none reverse'
        }
      });
      this._gsapAnimations.push(tween);
    }

    // 绘制渐变区域
    if (this.options.showArea) {
      this.drawArea(points);
    }
  }

  /**
   * 绘制渐变区域
   * @param {Array} points - 点数组
   */
  drawArea(points) {
    const { height, padding } = this.options;

    // 创建渐变（使用唯一 ID 避免多实例冲突）
    const gradientId = `areaGradient-${this._instanceId}`;
    const gradient = createSVGElement('linearGradient', {
      id: gradientId,
      x1: '0%',
      y1: '0%',
      x2: '0%',
      y2: '100%'
    });

    const stop1 = createSVGElement('stop', {
      offset: '0%',
      'stop-color': this.options.color,
      'stop-opacity': 0.3
    });

    const stop2 = createSVGElement('stop', {
      offset: '100%',
      'stop-color': this.options.color,
      'stop-opacity': 0
    });

    gradient.appendChild(stop1);
    gradient.appendChild(stop2);

    // 添加渐变定义
    const defs = createSVGElement('defs');
    defs.appendChild(gradient);
    this.svg.appendChild(defs);

    // 创建区域路径
    let areaPath = `M ${points[0].x} ${height - padding.bottom}`;
    areaPath += ` L ${points[0].x} ${points[0].y}`;

    for (let i = 1; i < points.length; i++) {
      areaPath += ` L ${points[i].x} ${points[i].y}`;
    }

    areaPath += ` L ${points[points.length - 1].x} ${height - padding.bottom} Z`;

    const area = createSVGElement('path', {
      d: areaPath,
      fill: `url(#${gradientId})`,
      opacity: 0
    });

    this.svg.appendChild(area);

    // 动画
    if (typeof gsap !== 'undefined') {
      const tween = gsap.to(area, {
        opacity: 1,
        duration: 1,
        delay: CHART_CONFIG.animation.duration / 1000,
        scrollTrigger: {
          trigger: this.container,
          start: 'top 80%',
          toggleActions: 'play none none reverse'
        }
      });
      this._gsapAnimations.push(tween);
    }
  }

  /**
   * 绘制数据点
   */
  drawDots() {
    if (!this.options.showDots) return;

    this.data.forEach((d, index) => {
      const cx = this.scale.x(d.x);
      const cy = this.scale.y(d.y);

      const dot = createSVGElement('circle', {
        cx: cx,
        cy: cy,
        r: 4,
        fill: this.options.color,
        stroke: '#050816',
        'stroke-width': 2,
        opacity: 0,
        transform: 'scale(0)',
        'transform-origin': `${cx}px ${cy}px`
      });

      this.svg.appendChild(dot);

      // 动画（从 scale(0) 弹入到 scale(1)）
      if (typeof gsap !== 'undefined') {
        const tween = gsap.to(dot, {
          opacity: 1,
          scale: 1,
          duration: 0.3,
          delay: (CHART_CONFIG.animation.duration / 1000) + (index * 0.1),
          scrollTrigger: {
            trigger: this.container,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        });
        this._gsapAnimations.push(tween);
      }
    });
  }

  /**
   * 绘制标签
   */
  drawLabels() {
    const { height, padding } = this.options;

    // X轴标签
    this.data.forEach(d => {
      const x = this.scale.x(d.x);
      const y = height - padding.bottom + 20;

      const label = createSVGElement('text', {
        x: x,
        y: y,
        'text-anchor': 'middle',
        fill: CHART_CONFIG.colors.text,
        'font-size': '12',
        'font-family': "'Source Sans 3', sans-serif"
      });
      label.textContent = d.label || d.x;

      this.svg.appendChild(label);
    });
  }

  /**
   * 暂停所有 GSAP 动画
   */
  pause() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.pause) tween.pause();
    });
  }

  /**
   * 恢复所有 GSAP 动画
   */
  start() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.resume) tween.resume();
    });
  }

  /**
   * 销毁图表，清理 GSAP 动画和 ScrollTrigger
   */
  destroy() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.kill) tween.kill();
    });
    this._gsapAnimations = [];
    if (this.svg && this.container) {
      this.container.innerHTML = '';
    }
  }
}

// ========================================
// 柱状图
// ========================================

/**
 * 柱状图类
 * 用于绘制 SVG 柱状图
 */
class BarChart {
  /**
   * @param {string} selector - 容器选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.container = document.querySelector(selector);
    if (!this.container) return;

    this.options = {
      width: 600,
      height: 300,
      padding: { top: 20, right: 20, bottom: 40, left: 60 },
      color: CHART_CONFIG.colors.primary,
      barWidth: 40,
      barGap: 8,
      ...options
    };

    this.data = options.data || [];
    this.svg = null;
    this._gsapAnimations = [];  // 存储 GSAP 动画引用
    this._instanceId = _barChartInstanceCount++;  // 唯一实例 ID

    this.init();
  }

  /**
   * 初始化图表
   */
  init() {
    if (!this.container || this.data.length === 0) return;

    // 创建 SVG
    this.svg = createSVGElement('svg', {
      viewBox: `0 0 ${this.options.width} ${this.options.height}`,
      class: 'chart-svg'
    });

    this.container.innerHTML = '';
    this.container.appendChild(this.svg);

    // 计算比例
    this.calculateScale();

    // 绘制图表
    this.drawGrid();
    this.drawBars();
    this.drawLabels();
  }

  /**
   * 计算比例尺
   * 当所有数据值为 0 时，使用 1 作为分母避免除以零产生 NaN
   */
  calculateScale() {
    const { width, height, padding } = this.options;
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const yValues = this.data.map(d => d.y);
    const yMax = Math.max(...yValues) || 1;  // 避免除以零

    this.scale = {
      x: (index) => padding.left + (chartWidth / this.data.length) * index + chartWidth / (this.data.length * 2),
      y: (value) => height - padding.bottom - (value / yMax) * chartHeight,
      height: (value) => (value / yMax) * chartHeight
    };
  }

  /**
   * 绘制网格
   */
  drawGrid() {
    const { width, height, padding } = this.options;
    const chartHeight = height - padding.top - padding.bottom;

    // 水平网格线
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;
      const line = createSVGElement('line', {
        x1: padding.left,
        y1: y,
        x2: width - padding.right,
        y2: y,
        stroke: CHART_CONFIG.colors.grid,
        'stroke-width': 1,
        'stroke-dasharray': '4 4'
      });
      this.svg.appendChild(line);
    }
  }

  /**
   * 绘制柱状图
   */
  drawBars() {
    const { height, padding } = this.options;

    this.data.forEach((d, index) => {
      const x = this.scale.x(index) - this.options.barWidth / 2;
      const barHeight = this.scale.height(d.y);
      const y = height - padding.bottom;

      // 创建渐变
      const gradient = createSVGElement('linearGradient', {
        id: `barGradient-${this._instanceId}-${index}`,
        x1: '0%',
        y1: '0%',
        x2: '0%',
        y2: '100%'
      });

      const stop1 = createSVGElement('stop', {
        offset: '0%',
        'stop-color': this.options.color
      });

      const stop2 = createSVGElement('stop', {
        offset: '100%',
        'stop-color': this.options.color,
        'stop-opacity': 0.6
      });

      gradient.appendChild(stop1);
      gradient.appendChild(stop2);

      // 添加渐变定义
      const defs = this.svg.querySelector('defs') || createSVGElement('defs');
      if (!this.svg.querySelector('defs')) {
        this.svg.appendChild(defs);
      }
      defs.appendChild(gradient);

      // 创建柱状
      const bar = createSVGElement('rect', {
        x: x,
        y: y,
        width: this.options.barWidth,
        height: 0,
        fill: `url(#barGradient-${this._instanceId}-${index})`,
        rx: 4,
        ry: 4
      });

      this.svg.appendChild(bar);

      // 动画
      if (typeof gsap !== 'undefined') {
        const tween = gsap.to(bar, {
          y: y - barHeight,
          height: barHeight,
          duration: 0.8,
          delay: index * 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: this.container,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        });
        this._gsapAnimations.push(tween);
      }
    });
  }

  /**
   * 绘制标签
   */
  drawLabels() {
    const { height, padding } = this.options;

    this.data.forEach((d, index) => {
      const x = this.scale.x(index);
      const y = height - padding.bottom + 20;

      // X轴标签
      const label = createSVGElement('text', {
        x: x,
        y: y,
        'text-anchor': 'middle',
        fill: CHART_CONFIG.colors.text,
        'font-size': '12',
        'font-family': "'Source Sans 3', sans-serif"
      });
      label.textContent = d.label || d.x;

      this.svg.appendChild(label);
    });
  }

  /**
   * 暂停所有 GSAP 动画
   */
  pause() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.pause) tween.pause();
    });
  }

  /**
   * 恢复所有 GSAP 动画
   */
  start() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.resume) tween.resume();
    });
  }

  /**
   * 销毁图表，清理 GSAP 动画和 ScrollTrigger
   */
  destroy() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.kill) tween.kill();
    });
    this._gsapAnimations = [];
    if (this.svg && this.container) {
      this.container.innerHTML = '';
    }
  }
}

// ========================================
// 环形图
// ========================================

/**
 * 环形图类
 * 用于绘制 SVG 环形图
 */
class RingChart {
  /**
   * @param {string} selector - 容器选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.container = document.querySelector(selector);
    if (!this.container) return;

    this.options = {
      size: 200,
      strokeWidth: 8,
      trackColor: CHART_CONFIG.colors.grid,
      progressColor: CHART_CONFIG.colors.primary,
      ...options
    };

    this.value = options.value || 0;
    this.maxValue = options.maxValue || 100;
    this.svg = null;
    this._gsapAnimations = [];  // 存储 GSAP 动画引用

    this.init();
  }

  /**
   * 初始化图表
   */
  init() {
    if (!this.container) return;

    const { size } = this.options;
    const center = size / 2;
    const radius = (size - this.options.strokeWidth) / 2;

    // 创建 SVG
    this.svg = createSVGElement('svg', {
      viewBox: `0 0 ${size} ${size}`,
      class: 'chart-svg'
    });

    this.container.innerHTML = '';
    this.container.appendChild(this.svg);

    // 绘制轨道
    this.drawTrack(center, radius);

    // 绘制进度
    this.drawProgress(center, radius);

    // 绘制中心文字
    this.drawCenterText(center);
  }

  /**
   * 绘制轨道
   * @param {number} cx - 中心X
   * @param {number} r - 半径
   */
  drawTrack(cx, r) {
    const track = createSVGElement('circle', {
      cx: cx,
      cy: cx,
      r: r,
      fill: 'none',
      stroke: this.options.trackColor,
      'stroke-width': this.options.strokeWidth
    });

    this.svg.appendChild(track);
  }

  /**
   * 绘制进度
   * @param {number} cx - 中心X
   * @param {number} r - 半径
   */
  drawProgress(cx, r) {
    const circumference = 2 * Math.PI * r;
    const progress = (this.value / this.maxValue) * circumference;

    const progressCircle = createSVGElement('circle', {
      cx: cx,
      cy: cx,
      r: r,
      fill: 'none',
      stroke: this.options.progressColor,
      'stroke-width': this.options.strokeWidth,
      'stroke-linecap': 'round',
      'stroke-dasharray': circumference,
      'stroke-dashoffset': circumference,
      transform: `rotate(-90 ${cx} ${cx})`
    });

    this.svg.appendChild(progressCircle);

    // 动画
    if (typeof gsap !== 'undefined') {
      const tween = gsap.to(progressCircle, {
        strokeDashoffset: circumference - progress,
        duration: 2,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: this.container,
          start: 'top 80%',
          toggleActions: 'play none none reverse'
        }
      });
      this._gsapAnimations.push(tween);
    }
  }

  /**
   * 绘制中心文字
   * @param {number} cx - 中心X
   */
  drawCenterText(cx) {
    // 数值
    const valueText = createSVGElement('text', {
      x: cx,
      y: cx - 5,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle',
      fill: CHART_CONFIG.colors.accent,
      'font-size': '32',
      'font-weight': '600',
      'font-family': "'JetBrains Mono', monospace"
    });
    valueText.textContent = this.value + '%';

    this.svg.appendChild(valueText);

    // 标签
    const labelText = createSVGElement('text', {
      x: cx,
      y: cx + 20,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle',
      fill: CHART_CONFIG.colors.text,
      'font-size': '12',
      'font-family': "'Source Sans 3', sans-serif"
    });
    labelText.textContent = this.options.label || '';

    this.svg.appendChild(labelText);
  }

  /**
   * 暂停所有 GSAP 动画
   */
  pause() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.pause) tween.pause();
    });
  }

  /**
   * 恢复所有 GSAP 动画
   */
  start() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.resume) tween.resume();
    });
  }

  /**
   * 销毁图表，清理 GSAP 动画和 ScrollTrigger
   */
  destroy() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.kill) tween.kill();
    });
    this._gsapAnimations = [];
    if (this.svg && this.container) {
      this.container.innerHTML = '';
    }
  }
}

// ========================================
// 心率波形（Canvas）
// ========================================

/**
 * 心率波形类
 * 使用 Canvas 绘制动态心率波形
 */
class HeartbeatWave {
  /**
   * @param {string} selector - Canvas选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');

    this.options = {
      color: CHART_CONFIG.colors.accent,
      lineWidth: 2,
      speed: 1.5,
      amplitude: 30,
      ...options
    };

    this.offset = 0;
    this.isRunning = false;
    this.animationId = null;

    // 事件监听器引用
    this._resizeHandler = null;

    this.init();
  }

  /**
   * 初始化
   */
  init() {
    this.resize();
    this.start();

    // 监听窗口大小变化（保存引用以便销毁时移除）
    this._resizeHandler = () => this.resize();
    window.addEventListener('resize', this._resizeHandler);
  }

  /**
   * 调整尺寸
   */
  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  /**
   * 启动动画
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  /**
   * 暂停动画
   */
  pause() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }

  /**
   * 销毁实例，清理监听器
   */
  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  /**
   * 动画循环
   */
  animate() {
    if (!this.isRunning) return;

    this.draw();
    this.offset += this.options.speed;

    this.animationId = requestAnimationFrame(() => this.animate());
  }

  /**
   * 简单的确定性伪随机（基于种子）
   * @param {number} seed - 种子值
   * @returns {number} 0~1 之间的伪随机数
   */
  seededRandom(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  /**
   * 绘制波形
   * 模拟真实 ECG 心电图：P波 → QRS复合波 → T波
   * 每个周期有微小差异，模拟真实心率变异性
   */
  draw() {
    const { width, height, ctx } = this;
    const { color, lineWidth, amplitude } = this.options;

    ctx.clearRect(0, 0, width, height);

    const centerY = height / 2;
    const cycleWidth = 180;
    const offset = this.offset % cycleWidth;

    // --- 绘制基线（半透明）---
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 1;
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // --- 绘制 ECG 波形 ---
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let x = 0; x < width; x++) {
      const absX = x + offset;
      const cycleNum = Math.floor(absX / cycleWidth);
      const phase = (absX % cycleWidth) / cycleWidth;

      // 每个周期的微小变异
      const cycleSeed = this.seededRandom(cycleNum);
      const beatVariation = 0.85 + cycleSeed * 0.3;          // 振幅 85%~115%
      const isWeak = cycleNum % 7 === 0;                       // 每7跳一次弱跳
      const amp = isWeak ? amplitude * 0.55 : amplitude * beatVariation;

      let y = centerY;

      if (phase < 0.1) {
        y = centerY;
      } else if (phase < 0.18) {
        // P波
        const t = (phase - 0.1) / 0.08;
        y = centerY - amp * 0.12 * Math.sin(t * Math.PI);
      } else if (phase < 0.22) {
        y = centerY;
      } else if (phase < 0.26) {
        // Q波
        const t = (phase - 0.22) / 0.04;
        y = centerY + amp * 0.1 * Math.sin(t * Math.PI);
      } else if (phase < 0.34) {
        // R波（主峰）
        const t = (phase - 0.26) / 0.08;
        y = centerY - amp * 0.9 * Math.sin(t * Math.PI);
      } else if (phase < 0.40) {
        // S波
        const t = (phase - 0.34) / 0.06;
        y = centerY + amp * 0.2 * Math.sin(t * Math.PI);
      } else if (phase < 0.50) {
        y = centerY;
      } else if (phase < 0.65) {
        // T波
        const t = (phase - 0.50) / 0.15;
        y = centerY - amp * 0.2 * Math.sin(t * Math.PI);
      } else {
        y = centerY;
      }

      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();

    // --- 扫描线光效 ---
    const scanX = width - (this.offset * 0.8) % (width + 60);
    if (scanX > 0 && scanX < width) {
      const gradient = ctx.createLinearGradient(scanX - 30, 0, scanX, 0);
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(1, color);
      ctx.beginPath();
      ctx.strokeStyle = gradient;
      ctx.lineWidth = lineWidth + 1;
      ctx.globalAlpha = 0.4;
      ctx.moveTo(Math.max(0, scanX - 30), centerY);
      ctx.lineTo(scanX, centerY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

// ========================================
// 交通流（Canvas）
// ========================================

/**
 * 交通流类
 * 使用 Canvas 绘制动态交通流
 */
class TrafficFlow {
  /**
   * @param {string} selector - Canvas选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');

    this.options = {
      particleCount: 20,
      particleSize: 3,
      color: CHART_CONFIG.colors.accent,
      speed: 1,
      ...options
    };

    this.particles = [];
    this.isRunning = false;
    this.animationId = null;

    // 事件监听器引用
    this._resizeHandler = null;

    this.init();
  }

  /**
   * 初始化
   */
  init() {
    this.resize();
    this.createParticles();
    this.start();

    // 保存引用以便销毁时移除（resize 后重建粒子以匹配新尺寸）
    this._resizeHandler = () => { this.resize(); this.createParticles(); };
    window.addEventListener('resize', this._resizeHandler);
  }

  /**
   * 调整尺寸
   */
  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  /**
   * 创建粒子
   */
  createParticles() {
    this.particles = [];

    for (let i = 0; i < this.options.particleCount; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        speed: 0.5 + Math.random() * this.options.speed,
        size: 2 + Math.random() * this.options.particleSize,
        opacity: 0.3 + Math.random() * 0.7
      });
    }
  }

  /**
   * 启动动画
   */
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  /**
   * 暂停动画
   */
  pause() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }

  /**
   * 销毁实例，清理监听器
   */
  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  /**
   * 动画循环
   */
  animate() {
    if (!this.isRunning) return;

    this.update();
    this.draw();

    this.animationId = requestAnimationFrame(() => this.animate());
  }

  /**
   * 更新粒子位置
   */
  update() {
    this.particles.forEach(p => {
      p.x += p.speed;

      // 超出边界后重置
      if (p.x > this.width + p.size) {
        p.x = -p.size;
        p.y = Math.random() * this.height;
      }
    });
  }

  /**
   * 绘制粒子
   */
  draw() {
    const { ctx, width, height } = this;

    // 清除画布
    ctx.clearRect(0, 0, width, height);

    // 绘制粒子
    this.particles.forEach(p => {
      ctx.beginPath();
      ctx.fillStyle = this.options.color;
      ctx.globalAlpha = p.opacity;
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      // 绘制拖尾（使用 globalAlpha 渐变代替 CanvasGradient，避免每帧创建对象）
      const trailLength = 20;
      const segments = 4;
      for (let i = 0; i < segments; i++) {
        const segX = p.x - trailLength * (1 - i / segments);
        const segEndX = p.x - trailLength * (1 - (i + 1) / segments);
        const segAlpha = p.opacity * 0.5 * ((i + 1) / segments);

        ctx.beginPath();
        ctx.strokeStyle = this.options.color;
        ctx.lineWidth = p.size * 0.5;
        ctx.globalAlpha = segAlpha;
        ctx.moveTo(segX, p.y);
        ctx.lineTo(segEndX, p.y);
        ctx.stroke();
      }
    });

    ctx.globalAlpha = 1;
  }
}

// ========================================
// 学习路径（SVG）
// ========================================

/**
 * 学习路径类
 * 使用 SVG 绘制学习路径可视化
 */
class LearningPath {
  /**
   * @param {string} selector - SVG选择器
   * @param {Object} options - 配置选项
   */
  constructor(selector, options = {}) {
    this.container = document.querySelector(selector);
    if (!this.container) return;

    this.options = {
      nodeCount: 5,
      nodeSize: 8,
      color: CHART_CONFIG.colors.primary,
      ...options
    };

    this.nodes = [];
    this.svg = null;
    this._gsapAnimations = [];  // 存储 GSAP 动画引用

    this.init();
  }

  /**
   * 初始化
   */
  init() {
    if (!this.container) return;

    // 创建 SVG
    this.svg = createSVGElement('svg', {
      viewBox: '0 0 300 200',
      class: 'learning-path-svg'
    });

    this.container.innerHTML = '';
    this.container.appendChild(this.svg);

    // 创建节点
    this.createNodes();

    // 绘制路径
    this.drawPath();

    // 绘制节点
    this.drawNodes();
  }

  /**
   * 创建节点
   */
  createNodes() {
    const { nodeCount } = this.options;

    for (let i = 0; i < nodeCount; i++) {
      const progress = i / (nodeCount - 1);
      const x = 30 + progress * 240;
      const y = 100 + Math.sin(progress * Math.PI * 2) * 40;

      this.nodes.push({ x, y, index: i });
    }
  }

  /**
   * 绘制路径
   */
  drawPath() {
    const pathData = createSmoothPath(this.nodes);

    const path = createSVGElement('path', {
      d: pathData,
      fill: 'none',
      stroke: CHART_CONFIG.colors.grid,
      'stroke-width': 2,
      'stroke-dasharray': '4 4'
    });

    this.svg.appendChild(path);

    // 绘制动画路径
    const animatedPath = createSVGElement('path', {
      d: pathData,
      fill: 'none',
      stroke: this.options.color,
      'stroke-width': 2,
      'stroke-linecap': 'round'
    });

    this.svg.appendChild(animatedPath);

    // 动画
    const length = getPathLength(animatedPath);
    animatedPath.style.strokeDasharray = length;
    animatedPath.style.strokeDashoffset = length;

    if (typeof gsap !== 'undefined') {
      const tween = gsap.to(animatedPath, {
        strokeDashoffset: 0,
        duration: 2,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: this.container,
          start: 'top 80%',
          toggleActions: 'play none none reverse'
        }
      });
      this._gsapAnimations.push(tween);
    }
  }

  /**
   * 绘制节点
   */
  drawNodes() {
    this.nodes.forEach((node, index) => {
      const transformOrigin = `${node.x}px ${node.y}px`;

      // 外圈
      const outerCircle = createSVGElement('circle', {
        cx: node.x,
        cy: node.y,
        r: this.options.nodeSize + 4,
        fill: 'none',
        stroke: this.options.color,
        'stroke-width': 2,
        opacity: 0,
        transform: 'scale(0)',
        'transform-origin': transformOrigin
      });

      this.svg.appendChild(outerCircle);

      // 内圈
      const innerCircle = createSVGElement('circle', {
        cx: node.x,
        cy: node.y,
        r: this.options.nodeSize,
        fill: '#050816',
        stroke: this.options.color,
        'stroke-width': 2,
        opacity: 0,
        transform: 'scale(0)',
        'transform-origin': transformOrigin
      });

      this.svg.appendChild(innerCircle);

      // 中心点
      const centerDot = createSVGElement('circle', {
        cx: node.x,
        cy: node.y,
        r: 3,
        fill: this.options.color,
        opacity: 0,
        transform: 'scale(0)',
        'transform-origin': transformOrigin
      });

      this.svg.appendChild(centerDot);

      // 动画
      if (typeof gsap !== 'undefined') {
        const delay = 0.5 + index * 0.3;

        const tween = gsap.to([outerCircle, innerCircle, centerDot], {
          opacity: 1,
          scale: 1,
          duration: 0.5,
          delay: delay,
          ease: 'back.out(1.7)',
          scrollTrigger: {
            trigger: this.container,
            start: 'top 80%',
            toggleActions: 'play none none reverse'
          }
        });
        this._gsapAnimations.push(tween);
      }
    });
  }

  /**
   * 暂停所有 GSAP 动画
   */
  pause() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.pause) tween.pause();
    });
  }

  /**
   * 恢复所有 GSAP 动画
   */
  start() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.resume) tween.resume();
    });
  }

  /**
   * 销毁图表，清理 GSAP 动画和 ScrollTrigger
   */
  destroy() {
    this._gsapAnimations.forEach(tween => {
      if (tween && tween.kill) tween.kill();
    });
    this._gsapAnimations = [];
    if (this.svg && this.container) {
      this.container.innerHTML = '';
    }
  }
}

// ========================================
// S6 未来交互 — 波形动画
// ========================================

/**
 * 交互波形类
 * 模拟 UI 脉冲 / 声波交互
 */
class InterfaceWave {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      color: CHART_CONFIG.colors.primary,
      speed: 2,
      ...options
    };

    this.offset = 0;
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.start();
    this._resizeHandler = () => this.resize();
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.offset += this.options.speed;
    this.draw();
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  draw() {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    // 多层波形
    const waves = [
      { freq: 0.015, amp: 0.25, alpha: 0.6, lineWidth: 2 },
      { freq: 0.025, amp: 0.15, alpha: 0.3, lineWidth: 1.5 },
      { freq: 0.04, amp: 0.1, alpha: 0.2, lineWidth: 1 }
    ];

    waves.forEach(wave => {
      ctx.strokeStyle = this.options.color;
      ctx.lineWidth = wave.lineWidth;
      ctx.globalAlpha = wave.alpha;
      ctx.beginPath();

      for (let x = 0; x < width; x++) {
        const t = (x + this.offset) * wave.freq;
        const y = height * 0.5
          + Math.sin(t) * height * wave.amp
          + Math.sin(t * 2.3) * height * wave.amp * 0.3;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    // 扫描线
    const scanX = (this.offset * 2) % width;
    const gradient = ctx.createLinearGradient(scanX - 30, 0, scanX, 0);
    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(1, this.options.color);
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(scanX, 0);
    ctx.lineTo(scanX, height);
    ctx.stroke();

    ctx.globalAlpha = 1;
  }
}

// ========================================
// S6 数据城市 — 网络节点
// ========================================

/**
 * 数据城市网络类
 * 城市数据流动的网络节点可视化
 */
class DataCityNetwork {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      nodeCount: 15,
      color: CHART_CONFIG.colors.accent,
      speed: 0.4,
      ...options
    };

    this.nodes = [];
    this.pulses = [];
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.createNodes();
    this.start();
    this._resizeHandler = () => { this.resize(); this.createNodes(); };
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  createNodes() {
    this.nodes = [];
    for (let i = 0; i < this.options.nodeCount; i++) {
      this.nodes.push({
        x: random(this.width * 0.05, this.width * 0.95),
        y: random(this.height * 0.05, this.height * 0.95),
        size: random(2, 5),
        pulse: random(0, Math.PI * 2)
      });
    }
    this.pulses = [];
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.update();
    this.draw();
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  update() {
    // 节点微动
    this.nodes.forEach(n => {
      n.pulse += 0.03;
    });

    // 随机产生数据脉冲
    if (Math.random() < 0.02 && this.pulses.length < 4) {
      const from = this.nodes[Math.floor(Math.random() * this.nodes.length)];
      const to = this.nodes[Math.floor(Math.random() * this.nodes.length)];
      if (from !== to) {
        this.pulses.push({ from, to, t: 0 });
      }
    }

    // 推进脉冲
    this.pulses = this.pulses.filter(p => {
      p.t += 0.02;
      return p.t < 1;
    });
  }

  draw() {
    const { ctx, width, height, nodes } = this;
    ctx.clearRect(0, 0, width, height);

    // 连线
    ctx.strokeStyle = CHART_CONFIG.colors.grid;
    ctx.lineWidth = 0.5;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 80) {
          ctx.globalAlpha = (1 - dist / 80) * 0.25;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }

    // 数据脉冲
    this.pulses.forEach(pulse => {
      const x = pulse.from.x + (pulse.to.x - pulse.from.x) * pulse.t;
      const y = pulse.from.y + (pulse.to.y - pulse.from.y) * pulse.t;
      ctx.globalAlpha = (1 - pulse.t) * 0.8;
      ctx.fillStyle = this.options.color;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 节点
    nodes.forEach(n => {
      const glow = Math.sin(n.pulse) * 0.3 + 0.7;
      ctx.globalAlpha = glow * 0.8;
      ctx.fillStyle = this.options.color;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.globalAlpha = 1;
  }
}

// ========================================
// S6 精准健康 — 心跳脉搏
// ========================================

/**
 * 健康脉搏类
 * 医疗级心跳波形 + 数据指标
 */
class HealthPulse {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      color: CHART_CONFIG.colors.accent,
      lineWidth: 2,
      speed: 1.5,
      ...options
    };

    this.offset = 0;
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.start();
    this._resizeHandler = () => this.resize();
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.offset += this.options.speed;
    this.draw();
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  draw() {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = this.options.color;
    ctx.lineWidth = this.options.lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const centerY = height / 2;
    const period = 150;

    ctx.beginPath();
    for (let x = 0; x < width; x++) {
      const t = (x + this.offset) % period;
      let y = centerY;

      // 心跳波形
      if (t > 60 && t < 65) {
        y = centerY - (height * 0.35) * (1 - (t - 60) / 5);
      } else if (t >= 65 && t < 70) {
        y = centerY - (height * 0.35) + (height * 0.5) * ((t - 65) / 5);
      } else if (t >= 70 && t < 75) {
        y = centerY + (height * 0.15) * (1 - (t - 70) / 5);
      } else if (t >= 75 && t < 80) {
        y = centerY + (height * 0.08) * ((t - 75) / 5);
      }

      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

// ========================================
// S6 智慧生态 — 粒子系统
// ========================================

/**
 * 生态粒子类
 * 漂浮粒子模拟自然生态循环
 */
class EcologyParticles {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      particleCount: 20,
      color: CHART_CONFIG.colors.primary,
      speed: 0.5,
      ...options
    };

    this.particles = [];
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.createParticles();
    this.start();
    this._resizeHandler = () => { this.resize(); this.createParticles(); };
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  createParticles() {
    this.particles = [];
    for (let i = 0; i < this.options.particleCount; i++) {
      this.particles.push({
        x: random(0, this.width),
        y: random(0, this.height),
        vx: random(-this.options.speed, this.options.speed),
        vy: random(-this.options.speed * 0.5, this.options.speed * 0.5),
        size: random(1.5, 4),
        opacity: random(0.2, 0.7),
        phase: random(0, Math.PI * 2)
      });
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.update();
    this.draw();
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  update() {
    this.particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.phase += 0.02;

      // 边界环绕
      if (p.x < -10) p.x = this.width + 10;
      if (p.x > this.width + 10) p.x = -10;
      if (p.y < -10) p.y = this.height + 10;
      if (p.y > this.height + 10) p.y = -10;
    });
  }

  draw() {
    const { ctx, width, height, particles } = this;
    ctx.clearRect(0, 0, width, height);

    // 粒子间微弱连线
    ctx.strokeStyle = CHART_CONFIG.colors.grid;
    ctx.lineWidth = 0.3;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 60) {
          ctx.globalAlpha = (1 - dist / 60) * 0.15;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.stroke();
        }
      }
    }

    // 粒子
    particles.forEach(p => {
      const glow = Math.sin(p.phase) * 0.2 + 0.8;
      ctx.globalAlpha = p.opacity * glow;
      ctx.fillStyle = this.options.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.globalAlpha = 1;
  }
}

// ========================================
// S5 智慧城市天际线
// ========================================

/**
 * 城市天际线类
 * 使用 Canvas 绘制动态城市轮廓 + 数据流
 */
class CityScape {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      buildingCount: 18,
      color: CHART_CONFIG.colors.accent,
      secondaryColor: CHART_CONFIG.colors.primary,
      speed: 0.6,
      ...options
    };

    this.buildings = [];
    this.dataFlows = [];
    this.frameCount = 0;
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.createBuildings();
    this.start();
    this._resizeHandler = () => { this.resize(); this.createBuildings(); };
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  /**
   * 创建建筑群
   */
  createBuildings() {
    this.buildings = [];
    const count = this.options.buildingCount;
    const gap = this.width / count;

    for (let i = 0; i < count; i++) {
      const x = gap * i + gap * 0.15;
      const w = gap * 0.7;
      // 中间高、两侧低的天际线轮廓
      const centerFactor = 1 - Math.abs(i - count / 2) / (count / 2);
      const baseH = this.height * 0.15;
      const maxH = this.height * 0.75;
      const h = baseH + (maxH - baseH) * (centerFactor * 0.6 + Math.random() * 0.4);

      this.buildings.push({
        x, w, h,
        windows: Math.floor(h / 12),   // 窗户行数
        phase: random(0, Math.PI * 2)
      });
    }

    this.dataFlows = [];
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.update();
    this.draw();
    this.frameCount++;
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  update() {
    // 随机产生数据流光点
    if (this.frameCount % 40 === 0 && this.dataFlows.length < 6) {
      const from = this.buildings[Math.floor(Math.random() * this.buildings.length)];
      const to = this.buildings[Math.floor(Math.random() * this.buildings.length)];
      if (from !== to) {
        this.dataFlows.push({ from, to, t: 0 });
      }
    }

    this.dataFlows = this.dataFlows.filter(f => {
      f.t += 0.025;
      return f.t < 1;
    });
  }

  draw() {
    const { ctx, width, height, buildings, dataFlows } = this;
    ctx.clearRect(0, 0, width, height);

    const groundY = height * 0.92;

    // 地平线渐变
    const horizonGrad = ctx.createLinearGradient(0, groundY - 20, 0, height);
    horizonGrad.addColorStop(0, 'transparent');
    horizonGrad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, groundY - 20, width, height - groundY + 20);

    // 绘制建筑
    buildings.forEach((b, i) => {
      const bx = b.x;
      const by = groundY - b.h;

      // 建筑主体
      const grad = ctx.createLinearGradient(bx, by, bx, groundY);
      grad.addColorStop(0, 'rgba(74, 122, 232, 0.25)');
      grad.addColorStop(1, 'rgba(74, 122, 232, 0.05)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, b.w, b.h);

      // 建筑轮廓
      ctx.strokeStyle = 'rgba(74, 122, 232, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bx, by, b.w, b.h);

      // 窗户（随机亮灭）
      const winW = 3;
      const winH = 4;
      const cols = Math.floor(b.w / 8);
      for (let row = 0; row < b.windows; row++) {
        for (let col = 0; col < cols; col++) {
          const wx = bx + 4 + col * 8;
          const wy = by + 6 + row * 12;
          const isLit = Math.sin(b.phase + row * 0.5 + col * 0.3 + this.frameCount * 0.008) > 0.1;
          ctx.fillStyle = isLit
            ? 'rgba(56, 189, 248, 0.6)'
            : 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(wx, wy, winW, winH);
        }
      }

      // 建筑顶部天线/尖顶（部分建筑）
      if (i % 3 === 0 && b.h > height * 0.4) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(74, 122, 232, 0.5)';
        ctx.lineWidth = 1;
        ctx.moveTo(bx + b.w / 2, by);
        ctx.lineTo(bx + b.w / 2, by - 15);
        ctx.stroke();

        // 顶部信号灯
        const blink = Math.sin(this.frameCount * 0.05 + i) > 0.5;
        if (blink) {
          ctx.beginPath();
          ctx.fillStyle = this.options.color;
          ctx.globalAlpha = 0.8;
          ctx.arc(bx + b.w / 2, by - 15, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    });

    // 数据流光点
    dataFlows.forEach(flow => {
      const fromX = flow.from.x + flow.from.w / 2;
      const fromY = groundY - flow.from.h;
      const toX = flow.to.x + flow.to.w / 2;
      const toY = groundY - flow.to.h;

      // 抛物线轨迹
      const t = flow.t;
      const midY = Math.min(fromY, toY) - 60;
      const x = fromX + (toX - fromX) * t;
      const y = fromY + (midY - fromY) * 4 * t * (1 - t) + (toY - fromY) * t * t;

      // 光点
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.fillStyle = this.options.color;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // 光晕
      ctx.globalAlpha = (1 - t) * 0.2;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();

      // 尾迹
      for (let s = 1; s <= 4; s++) {
        const st = t - s * 0.015;
        if (st < 0) break;
        const sx = fromX + (toX - fromX) * st;
        const sy = fromY + (midY - fromY) * 4 * st * (1 - st) + (toY - fromY) * st * st;
        ctx.globalAlpha = (1 - st) * 0.15;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.globalAlpha = 1;

    // 地平线
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    ctx.lineWidth = 1;
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
  }
}

// ========================================
// S3 神经网络可视化
// ========================================

/**
 * 神经网络类
 * 使用 Canvas 绘制多层神经网络，带数据脉冲动画
 */
class NeuralNetwork {
  constructor(selector, options = {}) {
    this.canvas = document.querySelector(selector);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.options = {
      layers: [4, 6, 8, 6, 4],       // 每层节点数：输入→隐藏→输出
      nodeRadius: 6,
      color: CHART_CONFIG.colors.primary,
      pulseSpeed: 1.5,
      pulseInterval: 80,              // 脉冲产生间隔（帧）
      connectionAlpha: 0.15,
      ...options
    };

    this.nodes = [];
    this.connections = [];
    this.pulses = [];
    this.frameCount = 0;
    this.isRunning = false;
    this.animationId = null;
    this._resizeHandler = null;

    this.init();
  }

  init() {
    this.resize();
    this.createNetwork();
    this.start();
    this._resizeHandler = () => { this.resize(); this.createNetwork(); };
    window.addEventListener('resize', this._resizeHandler);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
  }

  /**
   * 创建网络节点和连线
   */
  createNetwork() {
    const { layers, nodeRadius } = this.options;
    const layerCount = layers.length;
    const layerGap = this.width / (layerCount + 1);

    this.nodes = [];
    this.connections = [];

    // 生成节点坐标
    layers.forEach((nodeCount, layerIndex) => {
      const x = layerGap * (layerIndex + 1);
      const nodeGap = this.height / (nodeCount + 1);

      for (let i = 0; i < nodeCount; i++) {
        const y = nodeGap * (i + 1);
        this.nodes.push({
          x, y, layer: layerIndex, index: i,
          radius: nodeRadius,
          phase: random(0, Math.PI * 2)   // 呼吸相位
        });
      }
    });

    // 生成连线（相邻层之间全连接）
    for (let i = 0; i < this.nodes.length; i++) {
      for (let j = 0; j < this.nodes.length; j++) {
        if (this.nodes[j].layer === this.nodes[i].layer + 1) {
          this.connections.push({ from: this.nodes[i], to: this.nodes[j] });
        }
      }
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.animate();
  }

  pause() {
    this.isRunning = false;
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }

  destroy() {
    this.pause();
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
  }

  animate() {
    if (!this.isRunning) return;
    this.update();
    this.draw();
    this.frameCount++;
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  /**
   * 更新脉冲状态
   */
  update() {
    // 产生新脉冲
    if (this.frameCount % this.options.pulseInterval === 0) {
      const inputNodes = this.nodes.filter(n => n.layer === 0);
      const startNode = inputNodes[Math.floor(Math.random() * inputNodes.length)];
      this.pulses.push({
        from: startNode,
        to: null,
        current: startNode,
        targetLayer: 1,
        t: 0
      });
    }

    // 推进脉冲
    this.pulses = this.pulses.filter(pulse => {
      pulse.t += 0.04 * this.options.pulseSpeed;

      if (pulse.t >= 1) {
        // 到达目标节点，继续到下一层
        const nextLayer = pulse.targetLayer + 1;
        const currentLayer = this.nodes.filter(n => n.layer === pulse.targetLayer);

        if (currentLayer.length > 0 && nextLayer <= Math.max(...this.nodes.map(n => n.layer))) {
          const nextNodes = this.nodes.filter(n => n.layer === nextLayer);
          const nextNode = nextNodes[Math.floor(Math.random() * nextNodes.length)];
          pulse.from = pulse.current;
          pulse.current = nextNode;
          pulse.targetLayer = nextLayer;
          pulse.t = 0;
          return true;
        }
        return false; // 到达输出层，移除
      }
      return true;
    });
  }

  /**
   * 绘制网络
   */
  draw() {
    const { ctx, width, height, nodes, connections, pulses } = this;
    ctx.clearRect(0, 0, width, height);

    // 绘制连线
    connections.forEach(conn => {
      ctx.beginPath();
      ctx.strokeStyle = this.options.color;
      ctx.globalAlpha = this.options.connectionAlpha;
      ctx.lineWidth = 0.8;
      ctx.moveTo(conn.from.x, conn.from.y);
      ctx.lineTo(conn.to.x, conn.to.y);
      ctx.stroke();
    });

    // 绘制脉冲路径（高亮连线）
    pulses.forEach(pulse => {
      if (pulse.from && pulse.current) {
        const progress = pulse.t;
        const x = pulse.from.x + (pulse.current.x - pulse.from.x) * progress;
        const y = pulse.from.y + (pulse.current.y - pulse.from.y) * progress;

        // 脉冲光点
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = this.options.color;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();

        // 光晕
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();

        // 高亮连线
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = this.options.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pulse.from.x, pulse.from.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    });

    // 绘制节点
    nodes.forEach(node => {
      const glow = Math.sin(node.phase + this.frameCount * 0.02) * 0.3 + 0.7;

      // 外圈光晕
      ctx.globalAlpha = glow * 0.15;
      ctx.fillStyle = this.options.color;
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius + 6, 0, Math.PI * 2);
      ctx.fill();

      // 节点本体
      ctx.globalAlpha = glow * 0.85;
      ctx.fillStyle = '#050816';
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = this.options.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    ctx.globalAlpha = 1;
  }
}

// ========================================
// 图表管理器
// ========================================

/**
 * 图表管理器
 * 统一管理所有图表的初始化
 */
class ChartManager {
  constructor() {
    this.charts = [];
  }

  /**
   * 初始化所有图表
   */
  init() {
    // 初始化折线图
    const lineChart = new LineChart('.chart-line', {
      data: [
        { x: 2020, y: 1500, label: '2020' },
        { x: 2021, y: 2200, label: '2021' },
        { x: 2022, y: 3100, label: '2022' },
        { x: 2023, y: 4200, label: '2023' },
        { x: 2024, y: 5200, label: '2024' }
      ]
    });
    if (lineChart.svg) this.charts.push(lineChart);

    // 初始化柱状图
    const barChart = new BarChart('.chart-bar', {
      data: [
        { x: 2020, y: 120, label: '2020' },
        { x: 2021, y: 180, label: '2021' },
        { x: 2022, y: 250, label: '2022' },
        { x: 2023, y: 320, label: '2023' },
        { x: 2024, y: 380, label: '2024' }
      ]
    });
    if (barChart.svg) this.charts.push(barChart);

    // 初始化环形图
    const ringChart = new RingChart('.chart-ring', {
      value: 78,
      maxValue: 100,
      label: 'AI渗透率'
    });
    if (ringChart.svg) this.charts.push(ringChart);

    // 初始化心率波形 — 暖色，暗示医疗紧急场景
    const heartbeat = new HeartbeatWave('#heartbeat-canvas', { color: '#F87171' });
    if (heartbeat.canvas) this.charts.push(heartbeat);

    // 初始化交通流
    const traffic = new TrafficFlow('#traffic-canvas');
    if (traffic.canvas) this.charts.push(traffic);

    // 初始化学习路径
    const learningPath = new LearningPath('#learning-path-svg');
    if (learningPath.svg) this.charts.push(learningPath);

    // 初始化 S3 神经网络可视化
    const neuralNetwork = new NeuralNetwork('#network-canvas');
    if (neuralNetwork.canvas) this.charts.push(neuralNetwork);

    // 初始化 S5 智慧城市天际线
    const cityScape = new CityScape('#city-canvas');
    if (cityScape.canvas) this.charts.push(cityScape);

    // 初始化 S6 未来画布可视化
    const interfaceWave = new InterfaceWave('#future-interface-canvas');
    if (interfaceWave.canvas) this.charts.push(interfaceWave);

    const dataCity = new DataCityNetwork('#future-datacity-canvas');
    if (dataCity.canvas) this.charts.push(dataCity);

    const healthPulse = new HealthPulse('#future-health-canvas');
    if (healthPulse.canvas) this.charts.push(healthPulse);

    const ecology = new EcologyParticles('#future-ecology-canvas');
    if (ecology.canvas) this.charts.push(ecology);
  }

  /**
   * 暂停所有图表动画
   */
  pauseAll() {
    this.charts.forEach(chart => {
      if (chart.pause) chart.pause();
    });
  }

  /**
   * 恢复所有图表动画
   */
  resumeAll() {
    this.charts.forEach(chart => {
      if (chart.start) chart.start();
    });
  }

  /**
   * 销毁所有图表
   */
  destroyAll() {
    this.charts.forEach(chart => {
      if (chart.destroy) {
        chart.destroy();
      } else if (chart.pause) {
        chart.pause();
      }
    });
    this.charts = [];
  }
}

// ========================================
// 导出
// ========================================

export {
  LineChart,
  BarChart,
  RingChart,
  HeartbeatWave,
  TrafficFlow,
  LearningPath,
  InterfaceWave,
  DataCityNetwork,
  HealthPulse,
  EcologyParticles,
  NeuralNetwork,
  CityScape,
  ChartManager,
  CHART_CONFIG
};

// 浏览器环境挂载
if (typeof window !== 'undefined') {
  window.LineChart = LineChart;
  window.BarChart = BarChart;
  window.RingChart = RingChart;
  window.HeartbeatWave = HeartbeatWave;
  window.TrafficFlow = TrafficFlow;
  window.LearningPath = LearningPath;
  window.InterfaceWave = InterfaceWave;
  window.DataCityNetwork = DataCityNetwork;
  window.HealthPulse = HealthPulse;
  window.EcologyParticles = EcologyParticles;
  window.NeuralNetwork = NeuralNetwork;
  window.CityScape = CityScape;
  window.ChartManager = ChartManager;
}
