
import './Login.css'

function Login() {
  return (
    <div className="login-page">

      <div className="mountain mountain-one"></div>
      <div className="mountain mountain-two"></div>
      <div className="mountain mountain-three"></div>

      <div className="login-card">

        <div className="login-panel">

          <div className="login-brand">
            <div className="brand-mark">P</div>
            <span>PulseWorks <span className="ai">AI</span></span>
          </div>

          <div className="login-heading">
            <span className="subtitle">SECURE WORKSPACE ACCESS</span>
            <h1>Welcome back.</h1>
            <p>Sign in to continue to your workspace.</p>
          </div>

          <form onSubmit={(e) => e.preventDefault()}>

            <div className="input-group">
              <label htmlFor="email">WORK EMAIL</label>
              <input
                type="email"
                id="email"
                placeholder="Enter your email"
                required
              />
            </div>

            <div className="input-group">
              <div className="password-heading">
                <label htmlFor="password">PASSWORD</label>
                <a href="#">Forgot password?</a>
              </div>

              <input
                type="password"
                id="password"
                placeholder="Enter your password"
                required
              />
            </div>

            <label className="remember">
              <input type="checkbox" />
              <span>Remember me</span>
            </label>

            <button type="submit" className="sign-in-btn">
              Sign in <span>→</span>
            </button>

          </form>

          <div className="login-footer">
            <span>Protected enterprise access</span>
            <span>© 2026 PulseWorks AI</span>
          </div>

        </div>

        <div className="visual-panel">

          <div className="visual-grid"></div>
          <div className="visual-glow"></div>

          <div className="digital-art">
            <div className="art-ring ring-one"></div>
            <div className="art-ring ring-two"></div>
            <div className="art-core"></div>
          </div>

          <div className="visual-content">
            <span className="visual-label">INTELLIGENCE IN MOTION</span>
            <h2>
              Everything<br />
              works better<br />
              <span>together.</span>
            </h2>
            <p>
              One intelligent workspace for your people,
              projects and progress.
            </p>
          </div>

          <div className="visual-bottom">
            <span className="status-dot"></span>
            YOUR WORKSPACE. CONNECTED.
          </div>

        </div>

      </div>

    </div>
  )
}

export default Login
