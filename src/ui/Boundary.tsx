import { Component, type ReactNode } from 'react'
/** If a screen crashes, show a way back instead of a blank page. */
export class Boundary extends Component<{ children: ReactNode }, { err: string }> {
  state = { err: '' }
  static getDerivedStateFromError(e: Error) { return { err: e.message || 'error' } }
  render() {
    if (!this.state.err) return this.props.children
    return <div className="page"><div className="card col"><h2>😵 Ups</h2><p className="sm mut">{this.state.err}</p>
      <div className="row wrap"><button className="btn" onClick={() => { this.setState({ err: '' }); location.hash = ''; location.reload() }}>↻ Reload</button>
        <button className="btn ghost" onClick={() => { this.setState({ err: '' }) }}>←</button></div></div></div>
  }
}
