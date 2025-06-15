<script>
export default {
  data() {
    return {
      isPasswordVisible: false,
    }
  },
  methods: {
    togglePasswordVisibility() {
      this.isPasswordVisible = !this.isPasswordVisible;
    },
  },
}
</script>
<template>
  <div class="provider-page">
    <provider-sidebar></provider-sidebar>
    <provider-header></provider-header>
    <!-- Page Wrapper -->
    <div class="page-wrapper">
      <div class="content">
        <div class="container">
          <div class="customer-chat">
            <div class="row chat-window">
              <!-- Chat User List -->
              <div class="col-lg-4 chat-cont-left d-flex">
                <div class="card mb-3 mb-md-0 flex-fill">
                  <div class="chat-header">
                    <div class="mb-3">
                      <h6>Chats</h6>
                    </div>
                    <div class="position-relative mb-0">
                      <input
                        type="text"
                        placeholder="Search For Contacts or Messages"
                        class="form-control"
                      />
                      <div class="search-icon-right">
                        <span class="search_btn"><i class="feather-search"></i></span>
                      </div>
                    </div>
                  </div>
                  <div class="card-body chat-users-list chat-scroll pt-0">
                    <div class="chat-header inner-chat-header pt-0">
                      <div>
                        <h6>All Chats</h6>
                      </div>
                    </div>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member active mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online active flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-03.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Anthony Lewis</h6>
                          <p class="fs-14 text-gray">is typing ...</p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">02:40 PM</p>
                          <div class="d-flex align-items-center justify-content-end">
                            <i class="ti ti-pinned me-2"></i>
                            <span class="badge badge-danger rounded-pill">12</span>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-15.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Sarika Jain</h6>
                          <p class="fs-14 text-gray text-truncate">Do you know which</p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">06:12 AM</p>
                          <div class="d-flex align-items-center justify-content-end">
                            <i class="ti ti-pinned me-2"></i>
                            <i class="ti ti-checks text-success"></i>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-04.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Clyde Smith</h6>
                          <p class="fs-14 text-gray text-truncate">Haha oh man 🔥</p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">03:15 AM</p>
                          <div class="d-flex align-items-center justify-content-end">
                            <i class="ti ti-pinned me-2"></i>
                            <span class="badge badge-danger rounded-pill">55</span>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-20.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Estell Gibson</h6>
                          <p class="fs-14 text-danger d-flex align-items-center">
                            <i class="ti ti-video-off me-1"></i>Missed Video Call
                          </p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">03:15 AM</p>
                          <div class="d-flex align-items-center justify-content-end">
                            <i class="ti ti-heart-filled text-warning me-2"></i>
                            <i class="ti ti-checks text-success"></i>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-25.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Carla Jenkins</h6>
                          <p class="fs-14 text-success d-flex align-items-center">
                            <i class="ti ti-video me-1"></i>Incoming Video
                          </p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">Sunday</p>
                          <div>
                            <i class="ti ti-checks text-success"></i>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-05.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Federico Wells</h6>
                          <p class="fs-14 text-gray">
                            <i class="ti ti-photo me-1"></i>Photo
                          </p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">Wednesday</p>
                          <div>
                            <span class="badge badge-danger rounded-pill">25</span>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member mb-2"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-39.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Edward Lietz</h6>
                          <p class="fs-14 text-gray d-flex align-items-center">
                            <i class="ti ti-file me-1"></i>Document
                          </p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">02:40 PM</p>
                          <div>
                            <i class="ti ti-checks text-success"></i>
                          </div>
                        </div>
                      </div>
                    </a>
                    <a
                      href="javascript:void(0);"
                      class="d-flex justify-content-between chat-member"
                    >
                      <div class="d-flex align-items-center">
                        <div class="avatar avatar-lg online flex-shrink-0 me-2">
                          <img
                            src="@/assets/img/profiles/avatar-40.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div>
                          <h6 class="fs-16 fw-medium mb-1">Sharon Ford</h6>
                          <p class="fs-14 text-gray text-truncate">Hi How are you 🔥</p>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <div class="text-end">
                          <p class="mb-1 fs-14 text-gray">02:40 PM</p>
                          <div>
                            <span class="badge badge-danger rounded-pill">25</span>
                          </div>
                        </div>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
              <!-- Chat User List -->

              <!-- Chat Content -->
              <div class="col-lg-8 chat-cont-right chat-window-long">
                <!-- Chat History -->
                <div class="card chat-window mb-0 shadow-none">
                  <div class="card-header msg_head">
                    <div class="d-flex bd-highlight">
                      <a
                        id="back_user_list"
                        href="javascript:void(0)"
                        class="back-user-list"
                      >
                        <i class="fas fa-chevron-left"></i>
                      </a>
                      <div class="avatar avatar-lg online flex-shrink-0 me-2">
                        <img
                          class="rounded-circle"
                          src="@/assets/img/profiles/avatar-03.jpg"
                          alt="User"
                        />
                      </div>
                      <div>
                        <h6 class="fs-16 fw-medium mb-1">Anthony Lewis</h6>
                        <p class="fs-14">Online</p>
                      </div>
                    </div>
                    <div class="d-flex align-items-center send-action">
                      <a href="javascript:void(0);"><i class="ti ti-search fs-16"></i></a>
                      <a href="javascript:void(0);" class="me-0"
                        ><i class="ti ti-dots-vertical fs-16"></i
                      ></a>
                    </div>
                  </div>
                  <div class="card-body msg_card_body chat-scroll pt-0">
                    <ul class="list-unstyled">
                      <li class="sent-message-group">
                        <ul>
                          <li class="media sent d-flex align-items-end">
                            <div class="media-body flex-grow-1">
                              <div class="msg-box">
                                <div
                                  class="d-flex align-items-center justify-content-end mb-1"
                                >
                                  <span class="d-flex align-items-center fs-14"
                                    ><i class="ti ti-checks text-success me-2"></i>10:45
                                    am</span
                                  >
                                  <i class="ti ti-point-filled mx-1 text-light"></i>
                                  <p class="fs-14">You</p>
                                </div>
                                <div class="position-relative">
                                  <div class="sent-message">
                                    <p class="fs-14">
                                      Hi there! I'm interested in your services.
                                    </p>
                                  </div>
                                  <span class="drop-item message-more-option">
                                    <a
                                      href="javascript:void(0);"
                                      class="more-vertical-bar"
                                      data-bs-toggle="dropdown"
                                      aria-expanded="false"
                                    >
                                      <i class="ti ti-dots-vertical"></i>
                                    </a>
                                    <small class="dropdown-menu">
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-copy me-2"></i>Copy</a
                                      >
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-trash-2 me-2"></i>Delete</a
                                      >
                                    </small>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </li>
                          <li class="media sent d-flex align-items-end">
                            <div class="avatar avatar-lg flex-shrink-0">
                              <img
                                src="@/assets/img/profiles/avatar-04.jpg"
                                alt="User Image"
                                class="rounded-circle"
                              />
                            </div>
                            <div class="media-body flex-grow-1">
                              <div class="msg-box">
                                <div
                                  class="d-flex align-items-center justify-content-end mb-1"
                                >
                                  <span class="d-flex align-items-center fs-14"
                                    ><i class="ti ti-checks text-success me-2"></i>10:45
                                    am</span
                                  >
                                  <i class="ti ti-point-filled mx-1 text-light"></i>
                                  <p class="fs-14">You</p>
                                </div>
                                <div class="position-relative">
                                  <div class="sent-message">
                                    <p class="fs-14">
                                      Can you tell me more about what you offer?, Can you
                                      explain it breifly...
                                    </p>
                                  </div>
                                  <span class="drop-item message-more-option">
                                    <a
                                      href="javascript:void(0);"
                                      class="more-vertical-bar"
                                      data-bs-toggle="dropdown"
                                      aria-expanded="false"
                                    >
                                      <i class="ti ti-dots-vertical"></i>
                                    </a>
                                    <small class="dropdown-menu">
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-copy me-2"></i>Copy</a
                                      >
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-trash-2 me-2"></i>Delete</a
                                      >
                                    </small>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </li>
                        </ul>
                      </li>
                      <li class="media received d-flex align-items-end">
                        <div class="avatar avatar-lg flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-03.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div class="media-body flex-grow-1">
                          <div class="msg-box">
                            <div class="d-flex align-items-center mb-1">
                              <p class="fs-14 mb-0">Anthony Lewis</p>
                              <i class="ti ti-point-filled mx-1 text-light"></i>
                              <span class="d-flex align-items-center fs-14"
                                >10:45 am<i class="ti ti-checks text-success ms-2"></i
                              ></span>
                            </div>
                            <div class="position-relative">
                              <div class="received-message">
                                <p class="fs-14">
                                  Hi there! I'm interested in your services.
                                </p>
                              </div>
                              <span class="drop-item message-more-option">
                                <a
                                  href="javascript:void(0);"
                                  class="more-vertical-bar"
                                  data-bs-toggle="dropdown"
                                  aria-expanded="false"
                                >
                                  <i class="ti ti-dots-vertical"></i>
                                </a>
                                <small class="dropdown-menu">
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-copy me-2"></i>Copy</a
                                  >
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-trash-2 me-2"></i>Delete</a
                                  >
                                </small>
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                      <li class="text-center day-badge mb-4">
                        <span class="badge badge-dark rounded-pill mx-auto"
                          >Yesterday</span
                        >
                      </li>
                      <li class="media sent d-flex align-items-end">
                        <div class="avatar avatar-lg flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-04.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div class="media-body flex-grow-1">
                          <div class="msg-box">
                            <div
                              class="d-flex align-items-center justify-content-end mb-1"
                            >
                              <span class="d-flex align-items-center fs-14"
                                ><i class="ti ti-checks text-success me-2"></i>10:45
                                am</span
                              >
                              <i class="ti ti-point-filled mx-1 text-light"></i>
                              <p class="fs-14">You</p>
                            </div>
                            <div class="position-relative">
                              <div class="sent-message">
                                <p class="fs-14">
                                  Can you tell me more about what you offer?, Can you
                                  explain it breifly...
                                </p>
                              </div>
                              <span class="drop-item message-more-option">
                                <a
                                  href="javascript:void(0);"
                                  class="more-vertical-bar"
                                  data-bs-toggle="dropdown"
                                  aria-expanded="false"
                                >
                                  <i class="ti ti-dots-vertical"></i>
                                </a>
                                <small class="dropdown-menu">
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-copy me-2"></i>Copy</a
                                  >
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-trash-2 me-2"></i>Delete</a
                                  >
                                </small>
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                      <li class="media received d-flex align-items-end">
                        <div class="avatar avatar-lg flex-shrink-0">
                          <img
                            src="@/assets/img/profiles/avatar-03.jpg"
                            alt="User Image"
                            class="rounded-circle"
                          />
                        </div>
                        <div class="media-body flex-grow-1">
                          <div class="msg-box">
                            <div class="d-flex align-items-center mb-1">
                              <p class="fs-14 mb-0">Anthony Lewis</p>
                              <i class="ti ti-point-filled mx-1 text-light"></i>
                              <span class="d-flex align-items-center fs-14"
                                >08:00 AM<i class="ti ti-checks text-success ms-2"></i
                              ></span>
                            </div>
                            <div class="position-relative">
                              <div class="received-message">
                                <div class="d-flex align-items-center">
                                  <span
                                    class="avatar avatar-md rounded-circle bg-white text-dark flex-shrink-0 me-2"
                                    ><i class="ti ti-files fs-18"></i
                                  ></span>
                                  <div>
                                    <p class="mb-0 fs-14">Ecommerce.zip</p>
                                    <span class="fs-14">14.23 KB</span>
                                  </div>
                                </div>
                              </div>
                              <span class="drop-item message-more-option">
                                <a
                                  href="javascript:void(0);"
                                  class="more-vertical-bar"
                                  data-bs-toggle="dropdown"
                                  aria-expanded="false"
                                >
                                  <i class="ti ti-dots-vertical"></i>
                                </a>
                                <small class="dropdown-menu">
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-copy me-2"></i>Copy</a
                                  >
                                  <a class="dropdown-item" href="javascript:void(0);"
                                    ><i class="feather-trash-2 me-2"></i>Delete</a
                                  >
                                </small>
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                      <li class="sent-message-group">
                        <ul>
                          <li class="media sent d-flex align-items-end">
                            <div class="media-body flex-grow-1">
                              <div class="msg-box">
                                <div
                                  class="d-flex align-items-center justify-content-end mb-1"
                                >
                                  <span class="d-flex align-items-center fs-14"
                                    ><i class="ti ti-checks text-success me-2"></i>09:15
                                    AM</span
                                  >
                                  <i class="ti ti-point-filled mx-1 text-light"></i>
                                  <p class="fs-14">You</p>
                                </div>
                                <div class="position-relative">
                                  <div class="sent-message">
                                    <p class="fs-14">
                                      Hi there! I'm interested in learning more
                                    </p>
                                  </div>
                                  <span class="drop-item message-more-option">
                                    <a
                                      href="javascript:void(0);"
                                      class="more-vertical-bar"
                                      data-bs-toggle="dropdown"
                                      aria-expanded="false"
                                    >
                                      <i class="ti ti-dots-vertical"></i>
                                    </a>
                                    <small class="dropdown-menu">
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-copy me-2"></i>Copy</a
                                      >
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-trash-2 me-2"></i>Delete</a
                                      >
                                    </small>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </li>
                          <li class="media sent d-flex align-items-end">
                            <div class="avatar avatar-lg flex-shrink-0">
                              <img
                                src="@/assets/img/profiles/avatar-04.jpg"
                                alt="User Image"
                                class="rounded-circle"
                              />
                            </div>
                            <div class="media-body flex-grow-1">
                              <div class="msg-box">
                                <div
                                  class="d-flex align-items-center justify-content-end mb-1"
                                >
                                  <span class="d-flex align-items-center fs-14"
                                    ><i class="ti ti-checks text-success me-2"></i>09:15
                                    AM</span
                                  >
                                  <i class="ti ti-point-filled mx-1 text-light"></i>
                                  <p class="fs-14">You</p>
                                </div>
                                <div class="position-relative">
                                  <div class="sent-message">
                                    <p class="fs-14">
                                      Send me your Profile Video if Any??
                                    </p>
                                  </div>
                                  <span class="drop-item message-more-option">
                                    <a
                                      href="javascript:void(0);"
                                      class="more-vertical-bar"
                                      data-bs-toggle="dropdown"
                                      aria-expanded="false"
                                    >
                                      <i class="ti ti-dots-vertical"></i>
                                    </a>
                                    <small class="dropdown-menu">
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-copy me-2"></i>Copy</a
                                      >
                                      <a class="dropdown-item" href="javascript:void(0);"
                                        ><i class="feather-trash-2 me-2"></i>Delete</a
                                      >
                                    </small>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </li>
                        </ul>
                      </li>
                    </ul>
                  </div>
                  <div class="card-footer">
                    <div class="input-group">
                      <a href="javascript:void(0);" class="microphone-chat"
                        ><i class="ti ti-microphone fs-16"></i
                      ></a>
                      <input
                        class="form-control type_msg mh-auto empty_check"
                        placeholder="Type Your Message"
                      />
                      <div class="send-action">
                        <a href="javascript:void(0);"
                          ><i class="ti ti-mood-smile fs-16"></i
                        ></a>
                        <a href="javascript:void(0);"
                          ><i class="ti ti-folder fs-16"></i
                        ></a>
                        <a href="javascript:void(0);"
                          ><i class="ti ti-dots-vertical fs-16"></i
                        ></a>
                        <button class="btn btn-primary btn_send">
                          <i class="ti ti-send fs-16" aria-hidden="true"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <!-- /Chat Content -->
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- /Page Wrapper -->
    <!-- Delete Account -->
    <div class="modal fade custom-modal" id="del-account">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div
            class="modal-header d-flex align-items-center justify-content-between border-bottom"
          >
            <h5 class="modal-title">Delete Account</h5>
            <a href="javascript:void(0);" data-bs-dismiss="modal" aria-label="Close"
              ><i class="ti ti-circle-x-filled fs-20"></i
            ></a>
          </div>
          <form action="#">
            <div class="modal-body">
              <p class="mb-3">
                Are you sure you want to delete This Account? To delete your account, Type
                your password.
              </p>
              <div class="mb-0">
                <label class="form-label">Password</label>
                <div class="pass-group">
                  <input
                  :type="isPasswordVisible ? 'text' : 'password'"
                  class="form-control pass-input"
                  placeholder="*************"
                />
                <span
                  @click="togglePasswordVisibility"
                  :class="
                    isPasswordVisible
                      ? 'toggle-password feather-eye'
                      : 'toggle-password feather-eye-off'
                  "
                ></span>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <a
                href="javascript:void(0);"
                class="btn btn-light me-2"
                data-bs-dismiss="modal"
                >Cancel</a
              >
              <button type="submit" class="btn btn-dark" data-bs-dismiss="modal">Delete Account</button>
            </div>
          </form>
        </div>
      </div>
    </div>
    <!-- /Delete Account -->
  </div>
</template>
