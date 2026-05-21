export function initNavbar() {

  const profileBtn = document.getElementById("profileBtn");
  const dropdown = document.getElementById("dropdownMenu");
  const logoutBtn = document.getElementById("logoutBtn");

  // toggle dropdown
  profileBtn.addEventListener("click", () => {
    dropdown.classList.toggle("show");
  });


  // close dropdown when clicked outside
  document.addEventListener(
        "click",
        (e) => {

            if (
                !profileBtn.contains(
                    e.target
                )
                &&
                !dropdown.contains(
                    e.target
                )
            ) {

                dropdown.classList.remove(
                    "show"
                );
            }
        }
  );

  // // logout
  // logoutBtn.addEventListener("click", async () => {

  //   await fetch("/api/v1/auth/logout", {
  //     method: "POST",
  //     credentials: "include",
  //     headers: {
  //       Authorization: `Bearer ${localStorage.getItem("accessToken")}`
  //     }
  //   });

  //   localStorage.removeItem("accessToken");

  //   window.location.href = "login.html";
  // });

  //logout only if button exists
  if (logoutBtn){
    logoutBtn.addEventListener("click", async (e) => {
      e.preventDefault()

      try{
          await fetch("/api/v1/auth/logout", {
          method: "POST",
          credentials: "include",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("accessToken")}`
          }
        });

      }catch (err){
        console.log(err);
      }

      localStorage.removeItem("accessToken");

      localStorage.removeItem("user");

      window.location.href = "../auth/login.html";

    });
  }

}