export function renderNavbar() {
  return `
    <div class="navbar">

      <div class="logo">
        LearnHub
      </div>

      <div class="nav-right">

        <div class="profile" id="profileBtn">
          👤 My Account
        </div>

        <div class="dropdown" id="dropdownMenu">

          <a href="#">Profile</a>
          <a href="#">Settings</a>
          <a href="#" id="logoutBtn">Logout</a>

        </div>

      </div>

    </div>
  `;
}