<template>
  <footer>
    <div class="footer-top">
      <div class="container">
        <div class="row">
          <div class="col-md-6 col-xl-2">
            <div class="footer-widget">
              <h5 class="mb-4">Product</h5>
              <ul class="footer-menu">
                <li>
                  <a href="javascript:void(0);">Features</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Pricing</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Case studies</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Reviews</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Updates</a>
                </li>
              </ul>
            </div>
          </div>
          <div class="col-md-6 col-xl-2">
            <div class="footer-widget">
              <h5 class="mb-4">Support</h5>
              <ul class="footer-menu">
                <li>
                  <a href="javascript:void(0);">Getting started</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Help center</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Server status</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Report a bug</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Chat support</a>
                </li>
              </ul>
            </div>
          </div>
          <div class="col-md-6 col-xl-2">
            <div class="footer-widget">
              <h5 class="mb-4">For Provider</h5>
              <ul class="footer-menu">
                <li>
                  <router-link to="/pages/about-us">About</router-link>
                </li>
                <li>
                  <router-link to="/pages/contact-us">Contact us</router-link>
                </li>
                <li>
                  <a href="javascript:void(0);">Careers</a>
                </li>
                <li>
                  <router-link to="/pages/faq">Faq's</router-link>
                </li>
                <li>
                  <router-link to="/blogs/blog-list">Blog</router-link>
                </li>
              </ul>
            </div>
          </div>
          <div class="col-md-6 col-xl-2">
            <div class="footer-widget">
              <h5 class="mb-4">Support</h5>
              <ul class="footer-menu">
                <li>
                  <a href="javascript:void(0);">Getting started</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Help center</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Other Products</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Report a bug</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Chat support</a>
                </li>
              </ul>
            </div>
          </div>
          <div class="col-md-6 col-xl-4">
            <div class="footer-widget">
              <div class="card bg-light-200 border-0 mb-3">
                <div class="card-body">
                  <h5 class="mb-3">SignUp For Subscription</h5>
                  <div class="mb-3">
                    <input
                      type="text"
                      class="form-control"
                      placeholder="Enter Email Address"
                    />
                  </div>
                  <button type="submit" class="btn btn-linear-primary btn-lg w-100">
                    Subscribe
                  </button>
                </div>
              </div>
              <div class="d-flex align-items-center flex-wrap">
                <h6 class="fs-14 me-2">Download Our App</h6>
                <img src="@/assets/img/icons/app-store.svg" class="me-2" alt="img" />
                <img src="@/assets/img/icons/goolge-play.svg" class="me-2" alt="img" />
              </div>
            </div>
          </div>
        </div>
        <div class="d-flex align-items-center justify-content-between flex-wrap mt-3">
          <ul class="social-icon mb-3">
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/fb.svg" class="img" alt="icon"
              /></a>
            </li>
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/instagram.svg" class="img" alt="icon"
              /></a>
            </li>
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/twitter.svg" class="img" alt="icon"
              /></a>
            </li>
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/whatsapp.svg" class="img" alt="icon"
              /></a>
            </li>
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/youtube.svg" class="img" alt="icon"
              /></a>
            </li>
            <li>
              <a href="javascript:void(0);"
                ><img src="@/assets/img/icons/linkedin.svg" class="img" alt="icon"
              /></a>
            </li>
          </ul>
          <div class="d-flex align-items-center">
            <div class="dropdown me-3 mb-3">
              <a
                href="javascript:void(0);"
                class="dropdown-toggle bg-light-300 fw-medium"
                data-bs-toggle="dropdown"
              >
                <img
                  src="@/assets/img/flags/us.png"
                  class="flag me-2"
                  alt="Flag"
                />English
              </a>
              <ul class="dropdown-menu">
                <li>
                  <a class="dropdown-item" href="javascript:void(0);"
                    ><img
                      src="@/assets/img/flags/us.png"
                      class="flag me-2"
                      alt="Flag"
                    />English</a
                  >
                </li>
                <li>
                  <a class="dropdown-item" href="javascript:void(0);"
                    ><img
                      src="@/assets/img/flags/jp.png"
                      class="flag me-2"
                      alt="Flag"
                    />Japanese</a
                  >
                </li>
                <li>
                  <a class="dropdown-item" href="javascript:void(0);"
                    ><img
                      src="@/assets/img/flags/cn.png"
                      class="flag me-2"
                      alt="Flag"
                    />Chinese</a
                  >
                </li>
              </ul>
            </div>
            <div class="dropdown mb-3">
              <a
                href="javascript:void(0);"
                class="dropdown-toggle bg-light-300 fw-medium"
                data-bs-toggle="dropdown"
              >
                USD
              </a>
              <ul class="dropdown-menu">
                <li><a class="dropdown-item" href="javascript:void(0);">USD</a></li>
                <li><a class="dropdown-item" href="javascript:void(0);">EURO</a></li>
                <li><a class="dropdown-item" href="javascript:void(0);">YEN</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- Footer Bottom -->
    <div class="footer-bottom">
      <div class="container">
        <div class="row">
          <div class="col-md-12">
            <div class="d-flex align-items-center justify-content-between flex-wrap">
              <p class="mb-2">Copyright &copy; 2024 - All Rights Reserved Truelysell</p>
              <ul class="menu-links mb-2">
                <li>
                  <a href="javascript:void(0);"> Terms and Conditions</a>
                </li>
                <li>
                  <a href="javascript:void(0);">Privacy Policy</a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- /Footer Bottom -->
  </footer>
</template>
