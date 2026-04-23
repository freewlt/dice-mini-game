const GameScene = require('./scenes/GameScene')

class Main {
  constructor() {
    this.canvas = wx.createCanvas()
    this.ctx = this.canvas.getContext('2d')
    
    this.width = this.canvas.width
    this.height = this.canvas.height
    
    this.currentScene = new GameScene(this)
    this.loop()
  }
  
  loop() {
    this.update()
    this.render()
    requestAnimationFrame(this.loop.bind(this))
  }
  
  update() {
    if (this.currentScene && this.currentScene.update) {
      this.currentScene.update()
    }
  }
  
  render() {
    this.ctx.clearRect(0, 0, this.width, this.height)
    
    if (this.currentScene && this.currentScene.render) {
      this.currentScene.render(this.ctx)
    }
  }
}

module.exports = Main