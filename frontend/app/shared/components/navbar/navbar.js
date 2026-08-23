// import {initProfileRedirect} from "../userProfile.controller.js";


export function renderNavbar() {
  const token = localStorage.getItem("accessToken");

  const isLoggedIn = !!token;
  // console.log(token);
  console.log("isLogged: ",isLoggedIn);

  const user = JSON.parse(localStorage.getItem("user")) || "null"
  const isInstructor = user?.role === "instructor";
  console.log("isInstructor: ",isInstructor);
  console.log(user);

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
              <a href="../../auth/profile/userProfile.html">
                Profile
              </a>
              ${
                isInstructor
                ?
                `
                <a href="../../lms/instructor-Dashboard/instructorDashboard.html">
                  Instructor Dashboard
                </a>
                `
                : ""
              }
              <a href="../../settings/settings.html">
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