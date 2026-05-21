export function renderNavbar() {
  const token = localStorage.getItem("accessToken");

  const isLoggedIn = !!token;
  // console.log(token);
  console.log("isLogged: ",isLoggedIn);

  return `
    <div class="navbar">

      <div class="logo">
        LearnHub
      </div>

      <div class="nav-right">

        <div class="profile" id="profileBtn">
          👤 My Account
        </div>

        <div class="dropdown hidden" id="dropdownMenu">

          ${
            isLoggedIn
            ?
            `
              <a href="../profile/profile.html">
                Profile
              </a>
              <a href="../settings/settings.html">
                Settings
              </a>
              <a href="#" id="logoutBtn">
                Logout
              </a>
            `
            :
            `
              <a href="../../auth/login/login.html">
                Login
              </a>
              <a href="../../auth/signup/signup.html">
                SignUp
              </a>
              <a href="../../settings/settings.html">
                Settings
              </a>            
            `
          }

        </div>

      </div>

    </div>
  `;
}