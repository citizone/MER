<?php

use Botble\Mer\Http\Controllers\API\ApiContentExtensionController;
use Botble\Mer\Http\Controllers\API\ApiV2Controller;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Content, Blog, Extensions & Media Module Routes
|--------------------------------------------------------------------------
| Posts, Blog Categories, Sliders, Ads, Contacts, FAQs, Newsletters,
| Payments, Galleries, Testimonials, Blocks, Comments, Media, Custom Fields
*/

// 1. Blog & Content API
Route::get('posts', [ApiV2Controller::class, 'getPosts'])->name('posts.index');
Route::post('posts', [ApiV2Controller::class, 'createPost'])->name('posts.store');
Route::get('posts/{id}', [ApiV2Controller::class, 'getPost'])->name('posts.show');
Route::put('posts/{id}', [ApiV2Controller::class, 'updatePost'])->name('posts.update');
Route::delete('posts/{id}', [ApiV2Controller::class, 'deletePost'])->name('posts.destroy');
Route::get('post-categories', [ApiV2Controller::class, 'getPostCategories'])->name('post-categories.index');
Route::post('post-categories', [ApiV2Controller::class, 'createPostCategory'])->name('post-categories.store');
Route::put('post-categories/{id}', [ApiV2Controller::class, 'updatePostCategory'])->name('post-categories.update');
Route::delete('post-categories/{id}', [ApiV2Controller::class, 'deletePostCategory'])->name('post-categories.destroy');
Route::get('tags', [ApiV2Controller::class, 'getTags'])->name('tags.index');

// 2. Customer Interaction API (Contact, FAQ, Newsletter)
Route::get('contacts', [ApiV2Controller::class, 'getContacts'])->name('contacts.index');
Route::post('contacts', [ApiContentExtensionController::class, 'submitContact'])->name('contacts.store');
Route::get('contacts/{id}', [ApiV2Controller::class, 'getContact'])->name('contacts.show');
Route::delete('contacts/{id}', [ApiV2Controller::class, 'deleteContact'])->name('contacts.destroy');

Route::get('faqs', [ApiV2Controller::class, 'getFaqs'])->name('faqs.index');
Route::post('content/faqs', [ApiContentExtensionController::class, 'createFaq'])->name('faqs.store');
Route::get('content/faqs/{id}', [ApiContentExtensionController::class, 'getFaq'])->name('faqs.show');
Route::put('content/faqs/{id}', [ApiContentExtensionController::class, 'updateFaq'])->name('faqs.update');
Route::delete('content/faqs/{id}', [ApiContentExtensionController::class, 'deleteFaq'])->name('faqs.destroy');
Route::get('content/faq-categories', [ApiContentExtensionController::class, 'getFaqCategories'])->name('faqs.categories');

Route::get('newsletters', [ApiV2Controller::class, 'getNewsletters'])->name('newsletters.index');
Route::post('newsletters', [ApiContentExtensionController::class, 'subscribeNewsletter'])->name('newsletters.store');
Route::delete('newsletters/{id}', [ApiV2Controller::class, 'deleteNewsletter'])->name('newsletters.destroy');

// 3. Media, Sliders & Ads API
Route::get('sliders', [ApiV2Controller::class, 'getSliders'])->name('sliders.index');
Route::post('content/sliders', [ApiContentExtensionController::class, 'createSlider'])->name('sliders.store');
Route::get('sliders/{id}', [ApiV2Controller::class, 'getSlider'])->name('sliders.show');
Route::put('content/sliders/{id}', [ApiContentExtensionController::class, 'updateSlider'])->name('sliders.update');
Route::delete('content/sliders/{id}', [ApiContentExtensionController::class, 'deleteSlider'])->name('sliders.destroy');
Route::post('content/sliders/{id}/items', [ApiContentExtensionController::class, 'createSliderItem'])->name('sliders.items.store');
Route::put('content/sliders/items/{itemId}', [ApiContentExtensionController::class, 'updateSliderItem'])->name('sliders.items.update');
Route::delete('content/sliders/items/{itemId}', [ApiContentExtensionController::class, 'deleteSliderItem'])->name('sliders.items.destroy');
Route::get('ads', [ApiV2Controller::class, 'getAds'])->name('ads.index');

// 4. Payments & Gateways API
Route::get('payments', [ApiContentExtensionController::class, 'getPayments'])->name('payments.index');
Route::get('payments/gateways', [ApiContentExtensionController::class, 'getPaymentGateways'])->name('payments.gateways');
Route::post('payments/gateways/paypal', [ApiContentExtensionController::class, 'savePaypalSettings'])->name('payments.gateways.paypal');
Route::post('payments/gateways/stripe', [ApiContentExtensionController::class, 'saveStripeSettings'])->name('payments.gateways.stripe');
Route::post('payments/webhooks/paypal', [ApiContentExtensionController::class, 'paypalWebhook'])->name('payments.webhooks.paypal');
Route::post('payments/webhooks/stripe', [ApiContentExtensionController::class, 'stripeWebhook'])->name('payments.webhooks.stripe');
Route::get('payments/{id}', [ApiContentExtensionController::class, 'getPayment'])->name('payments.show');
Route::put('payments/{id}/status', [ApiContentExtensionController::class, 'updatePaymentStatus'])->name('payments.status');

// 5. Galleries & Testimonials API
Route::get('galleries', [ApiContentExtensionController::class, 'getGalleries'])->name('galleries.index');
Route::post('galleries', [ApiContentExtensionController::class, 'createGallery'])->name('galleries.store');
Route::get('galleries/{id}', [ApiContentExtensionController::class, 'getGallery'])->name('galleries.show');
Route::put('galleries/{id}', [ApiContentExtensionController::class, 'updateGallery'])->name('galleries.update');
Route::delete('galleries/{id}', [ApiContentExtensionController::class, 'deleteGallery'])->name('galleries.destroy');

Route::get('testimonials', [ApiContentExtensionController::class, 'getTestimonials'])->name('testimonials.index');
Route::post('testimonials', [ApiContentExtensionController::class, 'createTestimonial'])->name('testimonials.store');
Route::get('testimonials/{id}', [ApiContentExtensionController::class, 'getTestimonial'])->name('testimonials.show');
Route::put('testimonials/{id}', [ApiContentExtensionController::class, 'updateTestimonial'])->name('testimonials.update');
Route::delete('testimonials/{id}', [ApiContentExtensionController::class, 'deleteTestimonial'])->name('testimonials.destroy');

// 6. Custom Blocks & Comments API
Route::get('blocks', [ApiContentExtensionController::class, 'getBlocks'])->name('blocks.index');
Route::post('blocks', [ApiContentExtensionController::class, 'createBlock'])->name('blocks.store');
Route::get('blocks/{id}', [ApiContentExtensionController::class, 'getBlock'])->name('blocks.show');
Route::put('blocks/{id}', [ApiContentExtensionController::class, 'updateBlock'])->name('blocks.update');
Route::delete('blocks/{id}', [ApiContentExtensionController::class, 'deleteBlock'])->name('blocks.destroy');

Route::get('comments', [ApiContentExtensionController::class, 'getComments'])->name('comments.index');
Route::post('comments', [ApiContentExtensionController::class, 'submitComment'])->name('comments.store');
Route::put('comments/{id}/status', [ApiContentExtensionController::class, 'moderateComment'])->name('comments.moderate');
Route::delete('comments/{id}', [ApiContentExtensionController::class, 'deleteComment'])->name('comments.destroy');

// 7. Media & Upload API
Route::get('media/files', [ApiContentExtensionController::class, 'getMediaFiles'])->name('media.files');
Route::post('media/upload', [ApiContentExtensionController::class, 'uploadMedia'])->name('media.upload');

// 8. Languages & Custom Fields API
Route::get('languages', [ApiContentExtensionController::class, 'getLanguages'])->name('languages.index');
Route::get('custom-fields', [ApiContentExtensionController::class, 'getCustomFields'])->name('custom-fields.index');
Route::get('custom-fields/{id}', [ApiContentExtensionController::class, 'getCustomField'])->name('custom-fields.show');

// 9. CMS Pages & Navigation Menus API
Route::get('pages', [ApiContentExtensionController::class, 'getPages'])->name('pages.index');
Route::get('pages/{idOrSlug}', [ApiContentExtensionController::class, 'getPage'])->name('pages.show');
Route::get('menus', [ApiContentExtensionController::class, 'getMenus'])->name('menus.index');
Route::get('menus/{slug}', [ApiContentExtensionController::class, 'getMenu'])->name('menus.show');

