
function SideBar() {
  return (
    <aside className="sidebar">
      <h2 className="logo">PulseWorks AI</h2>

      <p className="menu-title">WORKSPACE</p>

      <nav>
        <a href="#" className="active">Dashboard</a>
        <a href="#">My Tasks</a>
        <a href="#">Projects</a>
        <a href="#">Team Members</a>
      </nav>

      <p className="menu-title">MANAGEMENT</p>

      <nav>
        <a href="#">Settings</a>
      </nav>
    </aside>
  )
}

export default Sidebar
