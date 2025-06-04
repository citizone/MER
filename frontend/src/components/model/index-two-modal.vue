<script>
import {computed, ref} from 'vue';

export default {
  setup() {
    const activeTab = ref(1);

    const setActiveTab = (tab) => {
      activeTab.value = tab;
    };

    const handleSubmit = () => {
      // Logic to handle form submission
    };

    const progressBarWidth = computed(() => {
      const percentages = [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 100];
      return `${percentages[activeTab.value - 1]}%`;
    });

    return {
      activeTab,
      setActiveTab,
      handleSubmit,
      progressBarWidth,
    };
  },
};
</script>

<template>
    <!-- Quote Modal -->
	<div class="modal fade" id="quote_modal" tabindex="-1" aria-hidden="true">
		<div class="modal-dialog modal-dialog-centered">
			<div class="modal-content">
				<div class="modal-header d-flex align-items-center justify-content-end pb-0 border-0">
					<a href="javascript:void(0);" data-bs-dismiss="modal" aria-label="Close"><i
							class="ti ti-circle-x-filled fs-20"></i></a>
				</div>
				<div class="progress-fieldset">
					<div class="modal-body">
						<div class="progress mb-3" role="progressbar" aria-valuenow="0" aria-valuemin="0"
							aria-valuemax="100" >
							<div class="progress-bar bg-success" :style="{ width: progressBarWidth }"></div>
						</div>
						<fieldset :class="['field-one', activeTab === 1 ? 'd-block' : 'd-none']">
							<h4 class="mb-3">What type of property needs cleaning?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="property1">
										Residential Property
									</label>
									<input class="form-check-input ms-0 mt-0" name="property" type="radio"
										id="property1" checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="property2">
										Commercial Property
									</label>
									<input class="form-check-input ms-0 mt-0" name="property" type="radio"
										id="property2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="property3">
										Commercial Property
									</label>
									<input class="form-check-input ms-0 mt-0" name="property" type="radio"
										id="property3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="property4">
										Public Facilities
									</label>
									<input class="form-check-input ms-0 mt-0" name="property" type="radio"
										id="property4">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(2)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 2 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How large is the property?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="size1">
										1RK
									</label>
									<input class="form-check-input ms-0 mt-0" name="size" type="radio" id="size1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="size2">
										1BHK
									</label>
									<input class="form-check-input ms-0 mt-0" name="size" type="radio" id="size2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="size3">
										2BHK
									</label>
									<input class="form-check-input ms-0 mt-0" name="size" type="radio" id="size3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="size4">
										3BHK
									</label>
									<input class="form-check-input ms-0 mt-0" name="size" type="radio" id="size4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="size5">
										4BHK
									</label>
									<input class="form-check-input ms-0 mt-0" name="size" type="radio" id="size5">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(1)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(3)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 3 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How large is the property?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room1">
										0
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room2">
										1
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room3">
										2
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room4">
										3
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room5">
										4
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="room6">
										5+
									</label>
									<input class="form-check-input ms-0 mt-0" name="room" type="radio" id="room6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(2)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(4)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 4 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How many bathroom(s) need cleaning?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom1">
										I don’t need bathroom cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom1" checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom2">
										1 bathroom
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom3">
										1 bathroom + 1 additional toilet
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom4">
										2 bathrooms
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom5">
										2 bathrooms + 1 additional toilet
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="bathroom6">
										3+ bathrooms
									</label>
									<input class="form-check-input ms-0 mt-0" name="bathroom" type="radio"
										id="bathroom6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(3)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(5)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 5 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How many bathroom(s) need cleaning?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony1">
										I don’t need balcony cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony2">
										1 balcony
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony3">
										1 balcony + 1 additional toilet
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony4">
										2 balconys
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony5">
										2 balconys + 1 additional toilet
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="balcony6">
										3+ balconys
									</label>
									<input class="form-check-input ms-0 mt-0" name="balcony" type="radio" id="balcony6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(4)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(6)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 6 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">What type of cleaning would you like?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean1">
										Standard Cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean2">
										1 clean
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean3">
										Move-out Cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean4">
										Deep Cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean5">
										Commercial Cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean6">
										Green Cleaning
									</label>
									<input class="form-check-input ms-0 mt-0" name="clean" type="radio" id="clean6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(5)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(7)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 7 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How often do you need cleaning?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="clean1">
										Daily
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="time2">
										Twice a week
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="time3">
										Weekly
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="time4">
										Every other week
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="time5">
										Once a month
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="time6">
										One time clean
									</label>
									<input class="form-check-input ms-0 mt-0" name="time" type="radio" id="time6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(6)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(8)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 8 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">Do you need any additional services?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service1">
										I don’t need any other services
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service1" checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service2">
										Bedsheet / linen changes
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service3">
										Furniture dusting
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service4">
										Utensils addon-serviceing
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service5">
										Washing clothes
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="addon-service6">
										Watering Plants
									</label>
									<input class="form-check-input ms-0 mt-0" name="addon-service" type="radio"
										id="addon-service6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(7)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(9)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 9 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">Which time(s) are you available for cleaning?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times1">
										Any time
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times2">
										Early morning ( before 9AM )
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times3">
										Morning ( 9AM - noon )
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times4">
										Early afternoon ( noon - 3PM )
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times5">
										Late afternoon ( 3 PM - 6PM )
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times5">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="times6">
										Evening ( after 6PM )
									</label>
									<input class="form-check-input ms-0 mt-0" name="times" type="radio" id="times6">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(8)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(10)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 10 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">How likely are you to make a hiring decision?</h4>
							<ul class="list-group group-radio mb-3">
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="hire1">
										I am ready to hire now
									</label>
									<input class="form-check-input ms-0 mt-0" name="hire" type="radio" id="hire1"
										checked>
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="hire2">
										I am definitely going to hire someone
									</label>
									<input class="form-check-input ms-0 mt-0" name="hire" type="radio" id="hire2">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="hire3">
										I am likely to hire someone
									</label>
									<input class="form-check-input ms-0 mt-0" name="hire" type="radio" id="hire3">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="hire4">
										I am possibly hire someone
									</label>
									<input class="form-check-input ms-0 mt-0" name="hire" type="radio" id="hire4">
								</li>
								<li
									class="list-group-item form-check d-flex align-items-center justify-content-between p-3">
									<label class="form-check-label" for="hire5">
										I am planning and researching
									</label>
									<input class="form-check-input ms-0 mt-0" name="hire" type="radio" id="hire5">
								</li>
							</ul>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(9)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(11)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 11 ? 'd-block' : 'd-none'">
							<h4 class="mb-1">Where do you need the cleaner?</h4>
							<p class="mb-3">The zip code or locality for the location where you require a cleaner.</p>
							<div class="input-group mb-3">
								<span class="input-group-text px-2 bg-white"><i class="ti ti-map-pin"></i></span>
								<input type="text" class="form-control border-start-0 ps-0">
							</div>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(10)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(12)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 12 ? 'd-block' : 'd-none'">
							<h4 class="mb-3">What email address would you like quotes sent to?</h4>
							<div class="input-group mb-3">
								<span class="input-group-text px-2 bg-white"><i class="ti ti-mail"></i></span>
								<input type="text" class="form-control border-start-0 ps-0">
							</div>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(11)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="setActiveTab(13)" class="btn btn-linear-primary next_btn">Continue</a>
							</div>
						</fieldset>
						<fieldset :class="activeTab === 13 ? 'd-block' : 'd-none'">
							<h4 class="mb-1">Your contact info stays private</h4>
							<p class="mb-3">Some providers prefer giving quotes by phone for more details</p>
							<div class="input-group mb-3">
								<span class="input-group-text px-2 bg-white"><i class="ti ti-phone"></i></span>
								<input type="text" class="form-control border-start-0 ps-0">
							</div>
							<div class="text-end">
								<a href="javascript:void(0);" @click="setActiveTab(12)" class="btn btn-light prev_btn me-3">Back</a>
								<a href="javascript:void(0);" @click="handleSubmit" data-bs-dismiss="modal" data-bs-toggle="modal"
									data-bs-target="#quote_success" class="btn btn-linear-primary next_btn">Submit</a>
							</div>
						</fieldset>
					</div>
				</div>
			</div>
		</div>
	</div>
	<!-- /Quote Modal -->

	 <!-- Success Modal -->
	<div class="modal fade" id="quote_success" tabindex="-1" aria-hidden="true">
		<div class="modal-dialog modal-dialog-centered">
			<div class="modal-content">
				<div class="modal-body text-center">
					<div class="mb-4">
						<span class="success-icon mx-auto mb-4">
							<i class="ti ti-check"></i>
						</span>
						<h4 class="mb-1">We’ve found the best options that fits you </h4>
						<p>Please check the email, we sent you the list of service providers to the email </p>
					</div>
					<div class="d-flex align-items-center justify-content-center">
						<a href="javascript:void(0);" data-bs-dismiss="modal" class="btn btn-light me-3">Close</a>
						<router-link to="/booking/booking-details" class="btn btn-linear-primary">Booking Details</router-link>
					</div>
				</div>
			</div>
		</div>
	</div>
	<!-- /Success Modal -->
</template>