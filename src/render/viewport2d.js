// V3.3 Unified 2D Canvas Viewport Manager (Letterbox & Expand, DPR cap <= 2, ResizeObserver, screenToWorld)
class Viewport2D {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas && canvas.getContext
      ? (canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'))
      : null;
    this.designWidth = opts.designWidth || 960;
    this.designHeight = opts.designHeight || 540;
    this.portraitDesignWidth = opts.portraitDesignWidth || 640;
    this.portraitDesignHeight = opts.portraitDesignHeight || 540;
    this.mode = opts.mode === 'letterbox' ? 'letterbox' : 'expand';
    this.maxDpr = opts.maxDpr || 2;
    this.onResize = opts.onResize || null;

    this.dpr = 1;
    this.cssWidth = this.designWidth;
    this.cssHeight = this.designHeight;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.worldWidth = this.designWidth;
    this.worldHeight = this.designHeight;
    this.isPortrait = false;

    this._onWindowResize = () => this.resize();
    this._observer = null;
    if (typeof ResizeObserver !== 'undefined' && canvas) {
      const target = canvas.parentElement || canvas;
      if (target) {
        this._observer = new ResizeObserver(() => this.resize());
        this._observer.observe(target);
      }
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', this._onWindowResize);
      window.addEventListener('orientationchange', this._onWindowResize);
    }
    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    let rect = null;
    if (typeof this.canvas.getBoundingClientRect === 'function') {
      rect = this.canvas.getBoundingClientRect();
    }
    if ((!rect || rect.width < 1 || rect.height < 1) && this.canvas.parentElement?.getBoundingClientRect) {
      const pRect = this.canvas.parentElement.getBoundingClientRect();
      if (pRect && pRect.width >= 1 && pRect.height >= 1) rect = pRect;
    }
    if (rect && rect.width >= 1 && rect.height >= 1) {
      this.cssWidth = Math.max(1, rect.width);
      this.cssHeight = Math.max(1, rect.height);
    } else if (this.cssWidth < 1 || this.cssHeight < 1) {
      this.cssWidth = this.designWidth;
      this.cssHeight = this.designHeight;
    }

    const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
    this.dpr = Math.min(Math.max(1, rawDpr), this.maxDpr);

    const targetW = Math.round(this.cssWidth * this.dpr);
    const targetH = Math.round(this.cssHeight * this.dpr);
    if (this.canvas.width !== targetW) this.canvas.width = targetW;
    if (this.canvas.height !== targetH) this.canvas.height = targetH;

    this.isPortrait = this.cssHeight > this.cssWidth;

    if (this.mode === 'letterbox') {
      this.scale = Math.min(this.cssWidth / this.designWidth, this.cssHeight / this.designHeight);
      this.worldWidth = this.designWidth;
      this.worldHeight = this.designHeight;
      this.offsetX = (this.cssWidth - this.worldWidth * this.scale) * 0.5;
      this.offsetY = (this.cssHeight - this.worldHeight * this.scale) * 0.5;
    } else {
      const dw = this.isPortrait ? this.portraitDesignWidth : this.designWidth;
      const dh = this.isPortrait ? this.portraitDesignHeight : this.designHeight;
      this.scale = Math.min(this.cssWidth / dw, this.cssHeight / dh);
      this.worldWidth = this.cssWidth / this.scale;
      this.worldHeight = this.cssHeight / this.scale;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    if (this.onResize) this.onResize(this);
  }

  beginFrame(bgColor = '#0b0f19') {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.setTransform(
      this.scale * this.dpr,
      0,
      0,
      this.scale * this.dpr,
      this.offsetX * this.dpr,
      this.offsetY * this.dpr
    );
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'letterbox') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.worldWidth, this.worldHeight);
      ctx.clip();
    }
  }

  endFrame() {
    if (this.mode === 'letterbox' && this.ctx) {
      this.ctx.restore();
    }
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas?.getBoundingClientRect
      ? this.canvas.getBoundingClientRect()
      : { left: 0, top: 0 };
    const safeScale = this.scale > 0 ? this.scale : 1;
    return {
      x: (clientX - rect.left - this.offsetX) / safeScale,
      y: (clientY - rect.top - this.offsetY) / safeScale
    };
  }

  destroy() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    if (typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', this._onWindowResize);
      window.removeEventListener('orientationchange', this._onWindowResize);
    }
  }
}
