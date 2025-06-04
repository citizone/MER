<script>
export default {
    data() {
        return {
            title: "Invoice",
            text: "Customer",
            text1: "Invoice",
        }
    },
}
</script>

<template>
    <layout-header></layout-header>
    <breadcrumb-index :title="title" :text="text" :text1="text1" />

    <!-- Page Wrapper -->
	<div class="page-wrapper">
		<div class="content">
			<div class="container">
				<div class="row justify-content-center">
					<div class="col-lg-10 mx-auto">
						<div class="breadcrumb">
							<nav aria-label="breadcrumb" class="page-breadcrumb">
								<ol class="breadcrumb">
									<li class="breadcrumb-item">
										<router-link to="/home/">Home</router-link>
									</li>
									<li class="breadcrumb-item" aria-current="page">Orders</li>
									<li class="breadcrumb-item" aria-current="page">ID 2378910</li>
								</ol>
							</nav>
						</div>
						<div class="row invoice-details">
							<div class="col-md-4">
								<div>
									<img src="@/assets/img/logo.svg" alt="img" class="img-fluid">
								</div>
							</div>
							<div class="col-md-8">
								<div class="text-end">
									<h5 class="mb-1">Invoice</h5>
									<div class="d-flex gap-3 justify-content-end">
										<span class="fs-12 d-flex align-items-center"><i class="ti ti-file-text me-1"></i>#LL2378910</span>
										<span class="fs-12 d-flex align-items-center"><i class="ti ti-calendar me-1"></i>Issue date: 22 Sep 2022</span>
										<span class="fs-12 d-flex align-items-center"><i class="ti ti-calendar me-1"></i>Due date: 25 Jan 2023</span>
									</div>
								</div>
							</div>
						</div>

						<!-- Invoice -->
						<div class="invoice-wrap">
							<div class="row">
								<div class="col-md-6">
									<div class="invoice-address">
										<h6 class="mb-2">Invoice From:</h6>
										<ul>
											<li>Truelysell</li>
											<li>367 Hillcrest Lane, Irvine, California, United States</li>
											<li class="mb-0">truelysell@example.com</li>
										</ul>
									</div>				
								</div>		
								<div class="col-md-6">
									<div class="invoice-address d-flex justify-content-end">
										<div>
											<h6 class="mb-2">Invoice To:</h6>
										<ul>
											<li>Example Company Name</li>
											<li>1620 Jerry Dove Drive Myrtle Beach, SC 29577</li>
											<li>LillianBMacon@rhyta.com</li>
										</ul>
										</div>
									</div>									
								</div>
								<div class="row">
									<div class="col-12 ">
										<div class="table-resposnive">
											<table class="table datatable">
												<thead>
													<tr>
														<th>Services</th>
														<th>Description</th>
														<th>Price</th>
														<th>Hours</th>
														<th>Total</th>
													</tr>
												</thead>
												<tbody>
													<tr>
														<td><p class="fs-14">Computer Repair</p></td>
														<td>
															<p class="fs-14 text-gray">Reliable computer repair,<br> fast and efficient.</p>
														
														</td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
														<td><p class="fs-14 text-gray">1 Hour</p></td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
													</tr>
													<tr>
														<td><p class="fs-14">Car Repair Services</p></td>
														<td>
															<p class="fs-14 text-gray">Trusted car repair for smooth,<br> safe driving.</p>
														
														</td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
														<td><p class="fs-14 text-gray">1 Hour</p></td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
													</tr>
													<tr>
														<td><p class="fs-14">Steam Car Wash</p></td>
														<td>
															<p class="fs-14 text-gray">Premium steam car wash<br> for a spotless shine.</p>
														
														</td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
														<td><p class="fs-14 text-gray">1 Hour</p></td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
													</tr>
													<tr>
														<td><p class="fs-14">House Cleaning </p></td>
														<td>
															<p class="fs-14 text-gray">Expert house cleaning for a<br> sparkling space.</p>
														
														</td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
														<td><p class="fs-14 text-gray">1 Hour</p></td>
														<td><span class="fs-14 text-gray">$80	 </span></td>
													</tr>
												</tbody>
											</table>
										</div>
									</div>
								</div>
								<div class="col-md-6">
									<div class="invoice-payment">
										<h6 class="mb-4">Payment info:</h6>
										<ul>
											<li>Credit Card - 123***********789</li>
											<li class="mb-0"><span>Amount:</span> $252.36</li>
										</ul>
									</div>	
								</div>
								<div class="col-md-6">
									<div class="d-flex justify-content-end">
										<div class="invoice-total">
											<ul>
												<li class="d-flex justify-content-between gap-5">Sub Total <span>$244.00</span></li>
												<li class="d-flex justify-content-between gap-5">Tax(5%) <span>$8.36</span></li>
												<li class="d-flex justify-content-between gap-5 mb-0">Total <span class="text-dark">$252.36</span></li>
											</ul>
										</div>	
									</div>
								</div>
								
								<div class="invoice-terms rounded">
									<h6 class="fs-14 mb-3">Terms & Conditions:</h6>
									<ul>
										<li>All payments must be made according to the agreed schedule. Late payments may incur additional fees.</li>
										<li class="mb-0">Cancellations must be made within 10 days of service. Refunds are subject to review and may not be granted if the service has been substantially performed.</li>
									</ul>
								</div>
							</div>								
						</div>

						
					</div>
				</div>
			</div>
		</div>
	</div>
	<!-- /Page Wrapper -->
</template>