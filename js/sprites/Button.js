class Button {
  constructor(x, y, width, height, text, color = '#5CB85C', textColor = '#ffffff', borderRadius = 0) {
    this.x = x
    this.y = y
    this.width = width
    this.height = height
    this.text = text
    this.color = color
    this.textColor = textColor
    this.borderRadius = borderRadius
  }
  
  isPointInside(px, py) {
    return px >= this.x && px <= this.x + this.width &&
           py >= this.y && py <= this.y + this.height
  }
  
  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y, x + w, y + r, r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + r, y + h)
    ctx.arcTo(x, y + h, x, y + h - r, r)
    ctx.lineTo(x, y + r)
    ctx.arcTo(x, y, x + r, y, r)
    ctx.closePath()
  }
  
  render(ctx) {
    // Button fill with optional rounded corners
    ctx.fillStyle = this.color
    if (this.borderRadius > 0) {
      this.drawRoundRect(ctx, this.x, this.y, this.width, this.height, this.borderRadius)
      ctx.fill()
    } else {
      ctx.fillRect(this.x, this.y, this.width, this.height)
    }
    
    // Button text
    ctx.fillStyle = this.textColor
    ctx.font = '16px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(this.text, this.x + this.width / 2, this.y + this.height / 2)
  }
}

module.exports = Button