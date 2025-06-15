<template>
    <!-- Footer -->
    <footer class="footer footer-second">

        <!-- Footer Top -->
        <div class="footer-top aos" data-aos="fade-up">
            <div class="container">
                <div class="row">
                    <div class="col-lg-3 col-md-6">
                        <!-- Footer Widget -->
                        <div class="footer-widget">
                            <div class="footer-logo">
                                <router-link to="/home/"><img src="@/assets/img/logo.svg" alt="logo"></router-link>
                            </div>
                            <div class="footer-content">
                                <h6 class="mb-3">Our Experts Are available 24/7</h6>
                                <div>
                                    <p class="fs-16"><span class="ti ti-device-mobile me-2"></span>1800 - 672 - 4399
                                    </p>
                                </div>
                                <div>
                                    <p class="fs-16"><span class="ti ti-device-mobile me-2"></span>info@example.com
                                    </p>
                                </div>
                            </div>
                            <div class="footer-selects">
                                <h2 class="footer-title">Language & Currency</h2>
                                <div class="row">
                                    <div class="col-lg-12 d-flex">
                                        <div class="footer-select">
                                            <img src="@/assets/img/icons/global.svg" alt="img">
                                            <vue-select                                                 
                                                :options="lang"
                                                placeholder="English"
                                            />
                                        </div>
                                        <div class="footer-select">
                                            <img src="@/assets/img/icons/dropdown.svg" class="footer-dropdown" alt="img">
                                            <vue-select                                                 
                                                :options="Dollars"
                                                placeholder="US Dollars"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <!-- /Footer Widget -->
                    </div>
                    <div class="col-lg-2 col-md-4">
                        <!-- Footer Widget -->
                        <div class="footer-widget footer-menus">
                            <h2 class="footer-title">Pages</h2>
                            <ul>
                                <li>
                                    <router-link to="/home/index-2">Home</router-link>
                                </li>
                                <li>
                                    <a href="#">For business</a>
                                </li>
                                <li>
                                    <router-link to="/service-categories/categories">All Categories</router-link>
                                </li>
                                <li>
                                    <router-link to="/pages/contact-us">Contact</router-link>
                                </li>
                                <li>
                                    <router-link to="/blogs/blog-list">Our Blog</router-link>
                                </li>
                            </ul>
                        </div>
                        <!-- /Footer Widget -->
                    </div>
                    <div class="col-lg-2 col-md-4">
                        <!-- Footer Widget -->
                        <div class="footer-widget footer-menus">
                            <h2 class="footer-title">About us</h2>
                            <ul>
                                <li>
                                    <router-link to="/pages/about-us">About</router-link>
                                </li>
                                <li>
                                    <router-link to="/service/search">Services</router-link>
                                </li>
                                <li>
                                    <router-link to="/pages/how-it-works">How we work</router-link>
                                </li>
                                <li>
                                    <a href="#">News</a>
                                </li>
                                <li>
                                    <a href="#">Help Guide</a>
                                </li>
                            </ul>
                        </div>
                        <!-- /Footer Widget -->
                    </div>
                    <div class="col-lg-2 col-md-4">
                        <!-- Footer Widget -->
                        <div class="footer-widget footer-menus">
                            <h2 class="footer-title">Resources</h2>
                            <ul>
                                <li>
                                    <a href="#">Download</a>
                                </li>
                                <li>
                                    <a href="#">Help Center</a>
                                </li>
                                <li>
                                    <a href="#">Guides</a>
                                </li>
                                <li>
                                    <a href="#">Partner Network</a>
                                </li>
                                <li>
                                    <a href="#">Guide</a>
                                </li>
                            </ul>
                        </div>
                        <!-- /Footer Widget -->
                    </div>
                    <div class="col-lg-3 col-md-6">
                        <!-- Footer Widget -->
                        <div class="footer-widget">
                            <h2 class="footer-subtitle">Newsletter Signup</h2>
                            <div class="subscribe-form mb-4">
                                <input type="email" class="form-control" placeholder="Enter Email Address">
                                <button type="submit" class="btn footer-btn">
                                    <i class="feather-send"></i>
                                </button>
                            </div>
                            <h2 class="footer-title">Follow Us</h2>
                            <div class="social-icon">
                                <ul class="mb-0">
                                    <li>
                                        <a href="javascript:void(0);"><i class="fa-brands fa-facebook"></i> </a>
                                    </li>
                                    <li>
                                        <a href="javascript:void(0);"><i class="fab fa-twitter"></i> </a>
                                    </li>
                                    <li>
                                        <a href="javascript:void(0);"><i class="fa-brands fa-instagram"></i></a>
                                    </li>
                                    <li>
                                        <a href="javascript:void(0);"><i class="fa-brands fa-linkedin"></i></a>
                                    </li>
                                </ul>
                            </div>

                        </div>
                        <!-- /Footer Widget -->
                    </div>
                </div>
            </div>
        </div>
        <!-- /Footer Top -->

        <!-- Footer Bottom -->
        <div class="footer-bottoms">
            <div class="container">
                <!-- Copyright -->
                <div class="copyright">
                    <div class="row align-items-center justify-content-between">
                        <div class="col-md-6">
                            <div class="copyright-text">
                                <p class="mb-0 fs-14">© 2025 Truelysell. All Rights Reserved.</p>
                            </div>
                        </div>

                        <div class="col-md-6">
                            <!-- Copyright Menu -->
                            <div class="copyright-menu">
                                <ul class="policy-menu">
                                    <li>
                                        <router-link to="/pages/privacy-policy">Home</router-link>
                                    </li>
                                    <li>
                                        <router-link to="/pages/terms-condition">Site Map</router-link>
                                    </li>
                                    <li>
                                        <router-link to="/pages/terms-condition">Privacy policy</router-link>
                                    </li>
                                    <li>
                                        <router-link to="/pages/terms-condition">Cookie Policy</router-link>
                                    </li>
                                </ul>
                            </div>
                            <!-- /Copyright Menu -->
                        </div>
                    </div>
                </div>
                <!-- /Copyright -->
            </div>
        </div>
        <!-- /Footer Bottom -->

    </footer>
    <!-- /Footer -->
</template>

<script>
export default {
    data() {
        return {
            lang: ["English","France","Spanish"],
            Dollars: ["US Dollars","INR","Kuwait"]
        }
    },
}
</script>