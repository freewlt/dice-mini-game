class Dice {
  constructor(x, y) {
    this.x = x
    this.y = y
    this.size = 110          // 骰子边长
    this.value = 1
    this.baseRotation = Math.PI / 4   // 固定 45° 菱形摆放
    this.rotation = this.baseRotation
    this.rotationSpeed = 0
    this.shakeOffset = { x: 0, y: 0 }
    this.shakeIntensity = 0
    this.scale = 1
  }

  // 点击检测（骰子是菱形旋转的正方形，用圆形近似判断更简单）
  isPointInside(x, y) {
    const dx = x - this.x
    const dy = y - this.y
    return Math.sqrt(dx * dx + dy * dy) <= this.size / 2 + 10
  }

  setValue(value) {
    this.value = value
    this.rotationSpeed = (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 0.4 + 0.25)
    this.shakeIntensity = 8
    this.scale = 1.06
  }

  stopRolling() {
    this.rotationSpeed = 0
    this.rotation = this.baseRotation   // 停止时回到菱形
    this.shakeIntensity = 0
    this.shakeOffset = { x: 0, y: 0 }
    this.scale = 1
  }

  update() {
    // 旋转：逐渐减速后停止，不归位
    if (Math.abs(this.rotationSpeed) > 0.005) {
      this.rotation += this.rotationSpeed
      this.rotationSpeed *= 0.91
    } else {
      this.rotationSpeed = 0
    }

    // 晃动
    if (this.shakeIntensity > 0.4) {
      this.shakeOffset.x = (Math.random() - 0.5) * this.shakeIntensity * 2
      this.shakeOffset.y = (Math.random() - 0.5) * this.shakeIntensity * 2
      this.shakeIntensity *= 0.88
    } else {
      this.shakeOffset.x = 0
      this.shakeOffset.y = 0
      this.shakeIntensity = 0
    }

    // 缩放回弹
    if (this.scale > 1) {
      this.scale -= 0.008
      if (this.scale < 1) this.scale = 1
    }
  }

  // 圆角矩形（以中心为原点）
  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y,     x + w, y + r,     r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + r, y + h)
    ctx.arcTo(x,     y + h, x,     y + h - r, r)
    ctx.lineTo(x, y + r)
    ctx.arcTo(x,     y,     x + r, y,         r)
    ctx.closePath()
  }

  render(ctx) {
    ctx.save()
    ctx.translate(this.x + this.shakeOffset.x, this.y + this.shakeOffset.y)
    ctx.rotate(this.rotation)          // 菱形旋转（含动画叠加）
    ctx.scale(this.scale, this.scale)

    const h = this.size / 2
    const r = 14                     // 圆角半径

    // ── 外阴影（先画偏移的灰色矩形）──
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.18)'
    ctx.shadowBlur  = 18
    ctx.shadowOffsetX = 4
    ctx.shadowOffsetY = 6
    ctx.fillStyle = '#ffffff'
    this.drawRoundRect(ctx, -h, -h, this.size, this.size, r)
    ctx.fill()
    ctx.restore()

    // ── 骰子主体：纯白 ──
    ctx.fillStyle = '#ffffff'
    this.drawRoundRect(ctx, -h, -h, this.size, this.size, r)
    ctx.fill()

    // ── 顶部高光（增加立体感）──
    const hiGrad = ctx.createLinearGradient(0, -h, 0, 0)
    hiGrad.addColorStop(0, 'rgba(255,255,255,0.85)')
    hiGrad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = hiGrad
    this.drawRoundRect(ctx, -h + 3, -h + 3, this.size - 6, this.size / 2, r - 3)
    ctx.fill()

    // ── 点数（随骰子一起转）──
    this._drawDots(ctx)

    ctx.restore()
  }

  _drawDots(ctx) {
    const dotR  = 9.5                  // 圆点半径（稍大）
    const off   = this.size / 3.2     // 圆点偏移量
    const COLOR = '#4CAF50'           // 清新绿

    const patterns = {
      1: [[0, 0]],
      2: [[-off, -off], [off, off]],
      3: [[-off, -off], [0, 0], [off, off]],
      4: [[-off, -off], [off, -off], [-off, off], [off, off]],
      5: [[-off, -off], [off, -off], [0, 0],     [-off, off], [off, off]],
      6: [[-off, -off], [off, -off], [-off, 0],  [off, 0],   [-off, off], [off, off]]
    }

    ctx.fillStyle = COLOR
    const dots = patterns[this.value] || patterns[1]
    dots.forEach(([dx, dy]) => {
      ctx.beginPath()
      ctx.arc(dx, dy, dotR, 0, Math.PI * 2)
      ctx.fill()
    })
  }
}

module.exports = Dice
