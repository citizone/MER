<script>
import {Fancybox} from "@fancyapps/ui";
import "@fancyapps/ui/dist/fancybox/fancybox.css";

export default {
  data() {
    return {
      title: "Service Details",
      text: "Service",
      text1: "Service Details",
    };
  },
  mounted() {
    // Initialize Fancybox on elements with the data-fancybox attribute
    Fancybox.bind("[data-fancybox]", {
      infinite: false, // optional: if you have multiple items, set to true if you want infinite scroll
    });
  },
};
</script>
<template>
  <layout-header></layout-header>
  <services-breadcrumb :title="title" :text="text" :text1="text1" />
  <div class="page-wrapper">
    <div class="content">
      <div class="container">
        <div class="row">
          <div class="col-xl-8">
            <div class="service-head mb-2">
              <div
                class="d-flex align-items-center justify-content-between flex-wrap mb-2"
              >
                <div>
                  <div class="d-flex align-items-center flex-wrap">
                    <h3 class="mb-2 me-2">Lighting Services</h3>
                    <span class="badge badge-purple-transparent mb-2"
                      ><i class="ti ti-calendar-check me-1"></i>6000+ Bookings</span
                    >
                  </div>
                  <div class="d-flex align-items-center flex-wrap mb-2">
                    <p class="me-3 mb-2">
                      <i class="ti ti-map-pin me-2"></i>18 Boon Lay Way, Singapore
                      <a
                        href="javascript:void(0);"
                        class="link-primary text-decoration-underline"
                        >View Location</a
                      >
                    </p>
                    <a href="javscript:void(0);" class="me-3 mb-2"
                      ><i class="ti ti-heart me-2"></i>Add to Wishlist</a
                    >
                    <a href="javscript:void(0);" class="me-3 mb-2"
                      ><i class="ti ti-share me-2"></i>Share Now</a
                    >
                  </div>
                </div>
                <div class="mb-2">
                  <div class="rate-item d-flex align-items-center">
                    <span class="avatar avatar-md me-2">
                      <i class="ti ti-star-filled"></i>
                    </span>
                    <div>
                      <h6 class="fs-16 fw-medium">4.9 / 5</h6>
                      <p>(255 reviews)</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card border-0">
              <div class="card-body">
                <!-- Slider -->

                <services-slider></services-slider>
                <!-- /Slider -->
              </div>
            </div>

            <ul class="nav nav-tabs nav-tabs-solid service-tabs mb-2">
              <li class="nav-item mb-3">
                <a class="nav-link active" href="#service-overview">Overview</a>
              </li>
              <li class="nav-item mb-3">
                <a class="nav-link" href="#service-offered">Services Offered</a>
              </li>
              <li class="nav-item mb-3">
                <a class="nav-link" href="#service-includes">Includes & Excludes</a>
              </li>
              <li class="nav-item mb-3">
                <a class="nav-link" href="#service-gallery">Gallery</a>
              </li>
              <li class="nav-item mb-3">
                <a class="nav-link" href="#service-video">Video</a>
              </li>
              <li class="nav-item mb-3">
                <a class="nav-link" href="#service-faq">FAQ's</a>
              </li>
            </ul>

            <div class="card border-0" id="service-overview">
              <div class="card-body">
                <div class="accordion service-accordion">
                  <div class="accordion-item">
                    <h2 class="accordion-header">
                      <button
                        class="accordion-button p-0"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#overview"
                        aria-expanded="false"
                      >
                        Service Overview
                      </button>
                    </h2>
                    <div id="overview" class="accordion-collapse collapse show">
                      <div
                        class="accordion-body border-top border-bottom-0 p-0 mt-3 pt-3"
                      >
                        <div class="more-text">
                          <p>
                            Provides reliable and professional electrical solutions for
                            residential and commercial clients. Our licensed electricians
                            are dedicated to delivering top-quality service, ensuring
                            safety, and meeting all your electrical needs. Committed to
                            providing high-quality electrical solutions with a focus on
                            safety and customer satisfaction. Our team of licensed
                            electricians is equipped to handle both residential and
                            commercial projects with expertise and care.
                          </p>
                          <p>
                            Comprehensive overview of Electrical Services, including the
                            types of services offered, key benefits, location, contact
                            details, special offers, and customer reviews.
                          </p>
                        </div>
                        <a
                          href="javascript:void(0);"
                          class="link-primary text-decoration-underline more-btn"
                          >Read More</a
                        >
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card border-0" id="service-offered">
              <div class="card-body">
                <div class="accordion service-accordion">
                  <div class="accordion-item">
                    <h2 class="accordion-header">
                      <button
                        class="accordion-button p-0"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#offer"
                        aria-expanded="false"
                      >
                        Additional Services
                      </button>
                    </h2>
                    <div id="offer" class="accordion-collapse collapse show">
                      <div
                        class="accordion-body border-top border-bottom-0 p-0 mt-3 pt-3"
                      >
                        <div
                          class="offer-item d-md-flex align-items-center justify-content-between bg-white mb-2"
                        >
                          <div class="d-sm-flex align-items-center mb-2">
                            <span class="avatar avatar-lg flex-shrink-0 me-2 mb-2">
                              <img
                                src="@/assets/img/services/service-thumb-03.jpg"
                                alt="img"
                                class="br-10"
                              />
                            </span>
                            <div class="mb-2">
                              <h6 class="fs-16 fw-medium">Electrical Repairs</h6>
                              <p class="fs-14">
                                Fixing faulty wiring, outlets, switches, and more to
                                ensure.
                              </p>
                            </div>
                          </div>
                          <div class="pb-3">
                            <h6 class="fs-16 fw-medium text-primary mb-0">$32.00</h6>
                            <p>30 Min</p>
                          </div>
                        </div>
                        <div
                          class="offer-item d-md-flex align-items-center justify-content-between bg-white mb-2"
                        >
                          <div class="d-sm-flex align-items-center mb-2">
                            <span class="avatar avatar-lg flex-shrink-0 me-2 mb-2">
                              <img
                                src="@/assets/img/services/service-thumb-06.jpg"
                                alt="img"
                                class="br-10"
                              />
                            </span>
                            <div class="mb-2">
                              <h6 class="fs-16 fw-medium">Panel Upgrades</h6>
                              <p>
                                Upgrade your electrical panel to handle increased power.
                              </p>
                            </div>
                          </div>
                          <div class="pb-3">
                            <h6 class="fs-16 fw-medium text-primary mb-0">$30.00</h6>
                            <p>30 Min</p>
                          </div>
                        </div>
                        <div
                          class="offer-item d-md-flex align-items-center justify-content-between bg-white mb-2"
                        >
                          <div class="d-sm-flex align-items-center mb-2">
                            <span class="avatar avatar-lg flex-shrink-0 me-2 mb-2">
                              <img
                                src="@/assets/img/services/service-thumb-05.jpg"
                                alt="img"
                                class="br-10"
                              />
                            </span>
                            <div class="mb-2">
                              <h6 class="fs-16 fw-medium">
                                Troubleshooting & Diagnostics
                              </h6>
                              <p>
                                Identify and resolve electrical issues quickly and
                                effectively.
                              </p>
                            </div>
                          </div>
                          <div class="pb-3">
                            <h6 class="fs-16 fw-medium text-primary mb-0">$40.00</h6>
                            <p>40 Min</p>
                          </div>
                        </div>
                        <div
                          class="offer-item d-md-flex align-items-center justify-content-between bg-white mb-0"
                        >
                          <div class="d-sm-flex align-items-center mb-2">
                            <span class="avatar avatar-lg flex-shrink-0 me-2 mb-2">
                              <img
                                src="@/assets/img/services/service-thumb-04.jpg"
                                alt="img"
                                class="br-10"
                              />
                            </span>
                            <div class="mb-2">
                              <h6 class="fs-16 fw-medium">
                                Lighting Installation & Maintenance
                              </h6>
                              <p>
                                Install and maintain energy-efficient lighting solutions
                              </p>
                            </div>
                          </div>
                          <div class="pb-3">
                            <h6 class="fs-16 fw-medium text-primary mb-0">$22.00</h6>
                            <p>20 Min</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card border-0" id="service-includes">
              <div class="card-body">
                <div class="accordion service-accordion">
                  <div class="accordion-item">
                    <h2 class="accordion-header">
                      <button
                        class="accordion-button p-0"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#include"
                        aria-expanded="false"
                      >
                        Includes
                      </button>
                    </h2>
                    <div id="include" class="accordion-collapse collapse show">
                      <div
                        class="accordion-body border-top border-bottom-0 p-0 mt-3 pt-3"
                      >
                        <div class="bg-light-200 p-3 pb-2 br-10">
                          <p class="d-inline-flex align-items-center mb-2 me-4">
                            <i class="feather-check-circle text-success me-2"></i>Haircut
                            & Hair Styles
                          </p>
                          <p class="d-inline-flex align-items-center mb-2 me-4">
                            <i class="feather-check-circle text-success me-2"></i>Shampoo
                            & Conditioning
                          </p>
                          <p class="d-inline-flex align-items-center mb-2 me-4">
                            <i class="feather-check-circle text-success me-2"></i>Beard
                            Trim/Shave
                          </p>
                          <p class="d-inline-flex align-items-center mb-2 me-4">
                            <i class="feather-check-circle text-success me-2"></i>Neck
                            Shave
                          </p>
                          <p class="d-inline-flex align-items-center mb-2 me-4">
                            <i class="feather-check-circle text-success me-2"></i>Hot
                            Towel Treatment
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <services-gallery></services-gallery>
            <div class="card border-0" id="service-video">
              <div class="card-body">
                <div class="accordion service-accordion">
                  <div class="accordion-item">
                    <h2 class="accordion-header">
                      <button
                        class="accordion-button p-0"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#video"
                        aria-expanded="false"
                      >
                        Video
                      </button>
                    </h2>
                    <div id="video" class="accordion-collapse collapse show">
                      <div class="accordion-body border-0 p-0 pt-3">
                        <div class="video-wrap">
                          <a
                            class="video-btn video-effect"
                            data-fancybox
                            href="https://www.youtube.com/watch?v=Vdp6x7Bibtk"
                          >
                            <i class="fa-solid fa-play"></i
                          ></a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card border-0" id="service-faq">
              <div class="card-body">
                <div class="accordion service-accordion">
                  <div class="accordion-item">
                    <h2 class="accordion-header">
                      <button
                        class="accordion-button p-0"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#faq"
                        aria-expanded="false"
                      >
                        FAQ's
                      </button>
                    </h2>
                    <div id="faq" class="accordion-collapse collapse show">
                      <div
                        class="accordion-body border-top border-bottom-0 p-0 mt-3 pt-3"
                      >
                        <div
                          class="accordion accordion-customicon1 faq-accordion"
                          id="accordionfaq"
                        >
                          <div class="accordion-item bg-light-200 mb-3">
                            <h2 class="accordion-header">
                              <button
                                class="accordion-button bg-light-200 br-10 fs-16 fw-medium"
                                type="button"
                                data-bs-toggle="collapse"
                                data-bs-target="#faq1"
                                aria-expanded="false"
                              >
                                What is included in a Classic Cut?
                              </button>
                            </h2>
                            <div
                              id="faq1"
                              class="accordion-collapse collapse show"
                              data-bs-parent="#accordionfaq"
                            >
                              <div class="accordion-body border-0 pt-0">
                                <p>
                                  The Classic Cut includes a consultation with your
                                  barber, a haircut tailored to your style, and final
                                  styling with product. It does not include a hair wash or
                                  beard trim.
                                </p>
                              </div>
                            </div>
                          </div>
                          <div class="accordion-item bg-light-200 mb-3">
                            <h2 class="accordion-header">
                              <button
                                class="accordion-button bg-light-200 br-10 fs-16 fw-medium collapsed"
                                type="button"
                                data-bs-toggle="collapse"
                                data-bs-target="#faq2"
                                aria-expanded="false"
                              >
                                Do you offer services for children?
                              </button>
                            </h2>
                            <div
                              id="faq2"
                              class="accordion-collapse collapse"
                              data-bs-parent="#accordionfaq"
                            >
                              <div class="accordion-body border-0 pt-0">
                                <p>
                                  The Classic Cut includes a consultation with your
                                  barber, a haircut tailored to your style, and final
                                  styling with product. It does not include a hair wash or
                                  beard trim.
                                </p>
                              </div>
                            </div>
                          </div>
                          <div class="accordion-item bg-light-200 mb-3">
                            <h2 class="accordion-header">
                              <button
                                class="accordion-button bg-light-200 br-10 fs-16 fw-medium collapsed"
                                type="button"
                                data-bs-toggle="collapse"
                                data-bs-target="#faq3"
                                aria-expanded="false"
                              >
                                What is the difference between a Hot Towel Shave and a
                                regular shave?
                              </button>
                            </h2>
                            <div
                              id="faq3"
                              class="accordion-collapse collapse"
                              data-bs-parent="#accordionfaq"
                            >
                              <div class="accordion-body border-0 pt-0">
                                <p>
                                  The Classic Cut includes a consultation with your
                                  barber, a haircut tailored to your style, and final
                                  styling with product. It does not include a hair wash or
                                  beard trim.
                                </p>
                              </div>
                            </div>
                          </div>
                          <div class="accordion-item bg-light-200">
                            <h2 class="accordion-header">
                              <button
                                class="accordion-button bg-light-200 br-10 fs-16 fw-medium collapsed"
                                type="button"
                                data-bs-toggle="collapse"
                                data-bs-target="#faq4"
                                aria-expanded="false"
                              >
                                Can I get a haircut and beard trim together?
                              </button>
                            </h2>
                            <div
                              id="faq4"
                              class="accordion-collapse collapse"
                              data-bs-parent="#accordionfaq"
                            >
                              <div class="accordion-body border-0 pt-0">
                                <p>
                                  The Classic Cut includes a consultation with your
                                  barber, a haircut tailored to your style, and final
                                  styling with product. It does not include a hair wash or
                                  beard trim.
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="card border-0">
              <div class="card-body">
                <div class="d-flex align-items-center justify-content-between flex-wrap">
                  <h4 class="mb-3">Reviews (45)</h4>
                  <a
                    href="javascript:void(0);"
                    data-bs-toggle="modal"
                    data-bs-target="#add-review"
                    class="btn btn-dark btn-sm mb-3"
                    >Write a Review</a
                  >
                </div>
                <div class="row align-items-center">
                  <div class="col-md-5">
                    <div class="rating-item bg-light-500 text-center mb-3">
                      <h5 class="mb-3">Customer Reviews & Ratings</h5>
                      <div
                        class="d-inline-flex align-items-center justify-content-center"
                      >
                        <i class="ti ti-star-filled text-warning me-1"></i>
                        <i class="ti ti-star-filled text-warning me-1"></i>
                        <i class="ti ti-star-filled text-warning me-1"></i>
                        <i class="ti ti-star-filled text-warning me-1"></i>
                        <i class="ti ti-star-filled text-warning"></i>
                      </div>
                      <p class="mb-3">(4.9 out of 5.0)</p>
                      <p class="text-gray-9">Based On 2,459 Reviews</p>
                    </div>
                  </div>
                  <div class="col-md-7">
                    <div class="rating-progress mb-3">
                      <div class="d-flex align-items-center mb-2">
                        <p class="me-2 text-nowrap mb-0">5 Star Ratings</p>
                        <div
                          class="progress w-100"
                          role="progressbar"
                          aria-valuenow="90"
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div class="progress-bar bg-warning" style="width: 90%"></div>
                        </div>
                        <p class="progress-count ms-2">2,547</p>
                      </div>
                      <div class="d-flex align-items-center mb-2">
                        <p class="me-2 text-nowrap mb-0">4 Star Ratings</p>
                        <div
                          class="progress mb-0 w-100"
                          role="progressbar"
                          aria-valuenow="80"
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div class="progress-bar bg-warning" style="width: 80%"></div>
                        </div>
                        <p class="progress-count ms-2">1,245</p>
                      </div>
                      <div class="d-flex align-items-center mb-2">
                        <p class="me-2 text-nowrap mb-0">3 Star Ratings</p>
                        <div
                          class="progress mb-0 w-100"
                          role="progressbar"
                          aria-valuenow="70"
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div class="progress-bar bg-warning" style="width: 70%"></div>
                        </div>
                        <p class="progress-count ms-2">600</p>
                      </div>
                      <div class="d-flex align-items-center mb-2">
                        <p class="me-2 text-nowrap mb-0">2 Star Ratings</p>
                        <div
                          class="progress mb-0 w-100"
                          role="progressbar"
                          aria-valuenow="90"
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div class="progress-bar bg-warning" style="width: 60%"></div>
                        </div>
                        <p class="progress-count ms-2">560</p>
                      </div>
                      <div class="d-flex align-items-center">
                        <p class="me-2 text-nowrap mb-0">1 Star Ratings</p>
                        <div
                          class="progress mb-0 w-100"
                          role="progressbar"
                          aria-valuenow="40"
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div class="progress-bar bg-warning" style="width: 40%"></div>
                        </div>
                        <p class="progress-count ms-2">400</p>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="card review-item mb-3">
                  <div class="card-body p-3">
                    <div class="review-info">
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap"
                      >
                        <div class="d-flex align-items-center mb-2">
                          <span class="avatar avatar-lg me-2 flex-shrink-0">
                            <img
                              src="@/assets/img/profiles/avatar-01.jpg"
                              class="rounded-circle"
                              alt="img"
                            />
                          </span>
                          <div>
                            <h6 class="fs-16 fw-medium">Adrian Hendriques</h6>
                            <div class="d-flex align-items-center flex-wrap date-info">
                              <p class="fs-14 mb-0">2 days ago</p>
                              <p class="fs-14 mb-0">Excellent service!</p>
                            </div>
                          </div>
                        </div>
                        <span
                          class="badge bg-success d-inline-flex align-items-center mb-2"
                        >
                          <i class="ti ti-star-filled me-1"></i>5
                        </span>
                      </div>
                      <p class="mb-2">
                        The electricians were prompt, professional, and resolved our
                        issues quickly.did a fantastic job upgrading our electrical panel.
                        Highly recommend them for any electrical work.
                      </p>
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap like-info"
                      >
                        <div class="d-inline-flex align-items-center">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Reply</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Like</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center"
                            ><i class="ti ti-thumb-down me-2"></i>Dislike</a
                          >
                        </div>
                        <div class="d-inline-flex align-items-center">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>45</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-down me-2"></i>21</a
                          >
                        </div>
                      </div>
                    </div>
                    <div class="review-info reply mt-2 p-3">
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap"
                      >
                        <div class="d-flex align-items-center mb-2">
                          <span class="avatar avatar-lg me-2 flex-shrink-0">
                            <img
                              src="@/assets/img/profiles/avatar-02.jpg"
                              class="rounded-circle"
                              alt="img"
                            />
                          </span>
                          <div>
                            <h6 class="fs-16 fw-medium">Stephen Vance</h6>
                            <div class="d-flex align-items-center flex-wrap date-info">
                              <p class="fs-14 mb-0">2 days ago</p>
                              <p class="fs-14 mb-0">Excellent service!</p>
                            </div>
                          </div>
                        </div>
                        <span
                          class="badge bg-success d-inline-flex align-items-center mb-2"
                        >
                          <i class="ti ti-star-filled me-1"></i>4
                        </span>
                      </div>
                      <p class="mb-2">Thank You!!! For Your Appreciation!!!</p>
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap like-info"
                      >
                        <div class="d-inline-flex align-items-center flex-wrap">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Reply</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Like</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center"
                            ><i class="ti ti-thumb-down me-2"></i>Dislike</a
                          >
                        </div>
                        <div class="d-inline-flex align-items-center">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>45</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-down me-2"></i>20</a
                          >
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="card review-item mb-3">
                  <div class="card-body p-3">
                    <div class="review-info">
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap"
                      >
                        <div class="d-flex align-items-center mb-2">
                          <span class="avatar avatar-lg me-2 flex-shrink-0">
                            <img
                              src="@/assets/img/profiles/avatar-03.jpg"
                              class="rounded-circle"
                              alt="img"
                            />
                          </span>
                          <div>
                            <h6 class="fs-16 fw-medium">Don Rosales</h6>
                            <div class="d-flex align-items-center flex-wrap date-info">
                              <p class="fs-14 mb-0">2 days ago</p>
                              <p class="fs-14 mb-0">Great Service!</p>
                            </div>
                          </div>
                        </div>
                        <span
                          class="badge bg-danger d-inline-flex align-items-center mb-2"
                        >
                          <i class="ti ti-star-filled me-1"></i>1
                        </span>
                      </div>
                      <p class="mb-2">
                        The quality of work was exceptional, and they left the site clean
                        and tidy. I was impressed by their attention to detail and
                        commitment to safety standards. Highly recommend their services!
                      </p>
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap like-info"
                      >
                        <div class="d-inline-flex align-items-center flex-wrap">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Reply</a
                          >
                        </div>
                        <div class="d-inline-flex align-items-center">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>15</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-down me-2"></i>1</a
                          >
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="card review-item mb-3">
                  <div class="card-body p-3">
                    <div class="review-info">
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap"
                      >
                        <div class="d-flex align-items-center mb-2">
                          <span class="avatar avatar-lg me-2 flex-shrink-0">
                            <img
                              src="@/assets/img/profiles/avatar-04.jpg"
                              class="rounded-circle"
                              alt="img"
                            />
                          </span>
                          <div>
                            <h6 class="fs-16 fw-medium">Paul Bronk</h6>
                            <div class="d-flex align-items-center flex-wrap date-info">
                              <p class="fs-14 mb-0">2 days ago</p>
                              <p class="fs-14 mb-0">Reliable and Trustworthy!</p>
                            </div>
                          </div>
                        </div>
                        <span
                          class="badge bg-success d-inline-flex align-items-center mb-2"
                        >
                          <i class="ti ti-star-filled me-1"></i>1
                        </span>
                      </div>
                      <p class="mb-2">
                        The quality of work was exceptional, and they left the site clean
                        and tidy. I was impressed by their attention to detail and
                        commitment to safety standards. Highly recommend their services!
                      </p>
                      <div
                        class="d-flex align-items-center justify-content-between flex-wrap like-info"
                      >
                        <div class="d-inline-flex align-items-center flex-wrap">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>Reply</a
                          >
                        </div>
                        <div class="d-inline-flex align-items-center">
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-up me-2"></i>10</a
                          >
                          <a
                            href="javascript:void(0);"
                            class="d-inline-flex align-items-center me-2"
                            ><i class="ti ti-thumb-down me-2"></i>2</a
                          >
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="text-center">
                  <a href="javascript:void(0);" class="btn btn-light btn-sm">Load More</a>
                </div>
              </div>
            </div>
          </div>
          <div class="col-xl-4 theiaStickySidebar">
            <div class="stickysidebar">
              <div class="card border-0">
                <div class="card-body">
                  <div class="d-flex align-items-center justify-content-between mb-3">
                    <h4>Pricing</h4>
                    <span
                      class="badge bg-success d-inline-flex align-items-center fw-medium"
                      ><i class="ti ti-circle-percentage me-1"></i>50% Offer</span
                    >
                  </div>
                  <div class="bg-light-500 br-10 p-3 mb-3 text-center">
                    <p class="fs-14 mb-1">Starts From</p>
                    <h4>
                      <span class="display-6 fw-bold">$457</span
                      ><span class="text-decoration-line-through text-default">
                        $875</span
                      >
                    </h4>
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between flex-wrap mb-2"
                  >
                    <h5 class="mb-2">Additional Services</h5>
                    <span class="badge badge-info-transparent fw-medium mb-2"
                      >2 Additional Service added</span
                    >
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between pb-2 mb-2 border-dashed border-bottom"
                  >
                    <div class="form-check mb-0">
                      <input
                        class="form-check-input"
                        type="checkbox"
                        id="product1"
                        checked=""
                      />
                      <label
                        class="form-check-label text-gray-9 fw-medium"
                        for="product1"
                      >
                        Home Lighting Design
                      </label>
                    </div>
                    <div class="text-end">
                      <h6 class="fs-14 fw-medium">$200</h6>
                      <p class="fs-12">10 Mins</p>
                    </div>
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom"
                  >
                    <div class="form-check mb-0">
                      <input
                        class="form-check-input"
                        type="checkbox"
                        id="product2"
                        checked=""
                      />
                      <label
                        class="form-check-label text-gray-9 fw-medium"
                        for="product2"
                      >
                        Panel Upgrades
                      </label>
                    </div>
                    <div class="text-end">
                      <h6 class="fs-14 fw-medium">$100</h6>
                      <p class="fs-12">15 Mins</p>
                    </div>
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between pb-2 mb-3"
                  >
                    <div class="form-check mb-0">
                      <input class="form-check-input" type="checkbox" id="product3" />
                      <label
                        class="form-check-label text-gray-9 fw-medium"
                        for="product3"
                      >
                        Electrical Installations
                      </label>
                    </div>
                    <div class="text-end">
                      <h6 class="fs-14 fw-medium">$300</h6>
                      <p class="fs-12">50 Mins</p>
                    </div>
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between p-2 bg-light-200 br-10 mb-3"
                  >
                    <h4 class="fs-16">Total Amount</h4>
                    <h6 class="fs-16">$547</h6>
                  </div>
                  <router-link
                    to="/booking/booking"
                    class="btn btn-lg btn-primary w-100 d-flex align-items-center justify-content-center mb-3"
                    ><i class="ti ti-calendar me-2"></i>Book Service</router-link
                  >
                  <a
                    href="javascript:void(0);"
                    data-bs-toggle="modal"
                    data-bs-target="#add-enquiry"
                    class="btn btn-lg btn-outline-light d-flex align-items-center justify-content-center w-100 mb-3"
                    ><i class="ti ti-mail me-2"></i>Send Enquiry</a
                  >
                  <div class="text-center">
                    <p class="fs-14 d-inline-flex align-items-center">
                      <i class="ti ti-info-circle-filled me-2"></i>Additional service are
                      frequently added
                    </p>
                  </div>
                </div>
              </div>
              <div class="card border-0">
                <div class="card-body">
                  <h4 class="mb-3">Contact Provider</h4>
                  <div class="provider-info bg-light-500 p-3 mb-4">
                    <div class="d-flex align-items-center">
                      <div class="avatar avatar-xl flex-shrink-0 me-3">
                        <img
                          src="@/assets/img/profiles/avatar-02.jpg"
                          alt="img"
                          class="img-fluid rounded-circle"
                        />
                        <span class="service-active-dot"
                          ><i class="ti ti-check"></i
                        ></span>
                      </div>
                      <div class="overflow-hidden">
                        <h5 class="text-truncate mb-1">Thomas Herzberg</h5>
                        <p class="fs-14">Member Since 14 Apr 2023</p>
                      </div>
                    </div>
                  </div>
                  <div class="row gx-3">
                    <div class="col-sm-6">
                      <div class="list-item text-center">
                        <h6 class="fs-14 fw-medium mb-1">Reviews & Ratings</h6>
                        <p class="fs-14">
                          <i class="ti ti-star-filled text-warning me-2"></i
                          ><span class="text-gray-9 fw-semibold">4.9 </span>(255 reviews)
                        </p>
                      </div>
                    </div>
                    <div class="col-sm-6">
                      <div class="list-item text-center">
                        <h6 class="fs-14 fw-medium mb-1">No of Listings</h6>
                        <p>274</p>
                      </div>
                    </div>
                  </div>
                  <div class="input-group mb-3">
                    <input
                      type="text"
                      class="form-control border-end-0"
                      placeholder="Name"
                    />
                    <span class="input-group-text bg-white"
                      ><i class="ti ti-user"></i
                    ></span>
                  </div>
                  <div class="input-group mb-3">
                    <input
                      type="text"
                      class="form-control border-end-0"
                      placeholder="Phone Number"
                    />
                    <span class="input-group-text bg-white"
                      ><i class="ti ti-phone"></i
                    ></span>
                  </div>
                  <div class="input-group mb-3">
                    <input
                      type="text"
                      class="form-control border-end-0"
                      placeholder="Email Address"
                    />
                    <span class="input-group-text bg-white"
                      ><i class="ti ti-mail"></i
                    ></span>
                  </div>
                  <div class="mb-3">
                    <textarea
                      class="form-control"
                      rows="3"
                      placeholder="Write a Message"
                    ></textarea>
                  </div>
                  <button type="submit" class="btn btn-dark btn-lg w-100">Submit</button>
                </div>
              </div>
              <div class="card border-0">
                <div class="card-body">
                  <h4 class="mb-3">Provider Details</h4>
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d6509170.989457427!2d-123.80081967108484!3d37.192957227641294!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x808fb9fe5f285e3d%3A0x8b5109a227086f55!2sCalifornia%2C%20USA!5e0!3m2!1sen!2sin!4v1669181581381!5m2!1sen!2sin"
                    allowfullscreen=""
                    loading="lazy"
                    referrerpolicy="no-referrer-when-downgrade"
                    class="contact-map mb-4"
                  ></iframe>
                  <div class="mb-2">
                    <p class="mb-2">
                      <i class="ti ti-map-pin me-2"></i>Hanover, Maryland
                    </p>
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between flex-wrap mb-2"
                  >
                    <p class="mb-2">
                      <i class="ti ti-mail me-2"></i>thomasxxxx@example.com
                    </p>
                    <a
                      href="javascript:void(0);"
                      class="link-primary text-decoration-underline mb-2"
                      >View Email</a
                    >
                  </div>
                  <div
                    class="d-flex align-items-center justify-content-between flex-wrap mb-2"
                  >
                    <p class="mb-2"><i class="ti ti-phone me-2"></i>+1 888 8XX XXXX</p>
                    <a
                      href="javascript:void(0);"
                      class="link-primary text-decoration-underline mb-2"
                      >View Phone Number</a
                    >
                  </div>
                  <div class="border-top pt-3 mb-4">
                    <router-link
                      to="/provider/provider-chat"
                      class="btn btn-lg btn-dark d-flex align-items-center justify-content-center"
                      ><i class="ti ti-message-2 me-2"></i>Chat with Provider</router-link
                    >
                  </div>
                  <div class="text-center">
                    <h6 class="fs-16 fw-medium mb-2">Social Profiles</h6>
                    <div class="social-icon justify-content-center">
                      <a href="javascript:void(0);" class="me-2"
                        ><img src="@/assets/img/icons/fb.svg" alt="img"
                      /></a>
                      <a href="javascript:void(0);" class="me-2"
                        ><img src="@/assets/img/icons/instagram.svg" alt="img"
                      /></a>
                      <a href="javascript:void(0);" class="me-2"
                        ><img src="@/assets/img/icons/twitter.svg" alt="img"
                      /></a>
                      <a href="javascript:void(0);" class="me-2"
                        ><img src="@/assets/img/icons/whatsapp.svg" alt="img"
                      /></a>
                      <a href="javascript:void(0);" class="me-2"
                        ><img src="@/assets/img/icons/youtube.svg" alt="img"
                      /></a>
                      <a href="javascript:void(0);"
                        ><img src="@/assets/img/icons/linkedin.svg" alt="img"
                      /></a>
                    </div>
                  </div>
                </div>
              </div>
              <a href="#" class="fs-14 text-danger mb-0"
                ><i class="ti ti-pennant-filled me-2"></i>Report Provider</a
              >
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <pages-footer></pages-footer>
  <service-details-modal></service-details-modal>
</template>
