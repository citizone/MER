<?php

use Botble\Mer\Http\Controllers\API\ApiTintucController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Tin Tức Anh Mập Module Routes
|--------------------------------------------------------------------------
| varient Database: Posts, Categories, Comments, Newsletters, Polls, Sync, Stats
*/

Route::prefix('tintuc')->as('tintuc.')->group(function (): void {
    Route::get('stats', [ApiTintucController::class, 'stats'])->name('stats');

    // Posts
    Route::get('posts', [ApiTintucController::class, 'getPosts'])->name('posts.index');
    Route::post('posts', [ApiTintucController::class, 'createPost'])->name('posts.store');
    Route::get('posts/{idOrSlug}', [ApiTintucController::class, 'getPost'])->name('posts.show');
    Route::put('posts/{id}', [ApiTintucController::class, 'updatePost'])->name('posts.update');
    Route::delete('posts/{id}', [ApiTintucController::class, 'deletePost'])->name('posts.destroy');

    // Categories
    Route::get('categories', [ApiTintucController::class, 'getCategories'])->name('categories.index');
    Route::post('categories', [ApiTintucController::class, 'createCategory'])->name('categories.store');
    Route::put('categories/{id}', [ApiTintucController::class, 'updateCategory'])->name('categories.update');
    Route::delete('categories/{id}', [ApiTintucController::class, 'deleteCategory'])->name('categories.destroy');

    // Comments
    Route::get('comments', [ApiTintucController::class, 'getComments'])->name('comments.index');
    Route::post('comments', [ApiTintucController::class, 'createComment'])->name('comments.store');
    Route::put('comments/{id}/approve', [ApiTintucController::class, 'approveComment'])->name('comments.approve');
    Route::delete('comments/{id}', [ApiTintucController::class, 'deleteComment'])->name('comments.destroy');

    // Tags
    Route::get('tags', [ApiTintucController::class, 'getTags'])->name('tags.index');
    Route::post('tags', [ApiTintucController::class, 'createTag'])->name('tags.store');
    Route::delete('tags/{id}', [ApiTintucController::class, 'deleteTag'])->name('tags.destroy');

    // Pages
    Route::get('pages', [ApiTintucController::class, 'getPages'])->name('pages.index');
    Route::post('pages', [ApiTintucController::class, 'createPage'])->name('pages.store');
    Route::put('pages/{id}', [ApiTintucController::class, 'updatePage'])->name('pages.update');
    Route::delete('pages/{id}', [ApiTintucController::class, 'deletePage'])->name('pages.destroy');

    // Contacts
    Route::get('contacts', [ApiTintucController::class, 'getContacts'])->name('contacts.index');
    Route::delete('contacts/{id}', [ApiTintucController::class, 'deleteContact'])->name('contacts.destroy');

    // Media
    Route::get('media', [ApiTintucController::class, 'getMedia'])->name('media.index');
    Route::post('media/upload', [ApiTintucController::class, 'uploadMedia'])->name('media.upload');
    Route::delete('media/{id}', [ApiTintucController::class, 'deleteMedia'])->name('media.destroy');

    // Settings & Users
    Route::get('settings', [ApiTintucController::class, 'getSettings'])->name('settings.index');
    Route::put('settings', [ApiTintucController::class, 'updateSettings'])->name('settings.update');
    Route::get('users', [ApiTintucController::class, 'getUsers'])->name('users.index');

    // Newsletters & Polls
    Route::get('newsletters', [ApiTintucController::class, 'getNewsletters'])->name('newsletters.index');
    Route::post('newsletters/subscribe', [ApiTintucController::class, 'subscribe'])->name('newsletters.subscribe');
    Route::get('polls', [ApiTintucController::class, 'getPolls'])->name('polls.index');
    Route::post('polls', [ApiTintucController::class, 'createPoll'])->name('polls.store');
    Route::delete('polls/{id}', [ApiTintucController::class, 'deletePoll'])->name('polls.destroy');

    // Themes & Navigation
    Route::get('themes', [ApiTintucController::class, 'getThemes'])->name('themes.index');
    Route::get('navigation', [ApiTintucController::class, 'getNavigation'])->name('navigation.index');
    Route::post('navigation', [ApiTintucController::class, 'createNavigation'])->name('navigation.store');
    Route::delete('navigation/{id}', [ApiTintucController::class, 'deleteNavigation'])->name('navigation.destroy');

    // RSS Feeds
    Route::get('rss-feeds', [ApiTintucController::class, 'getRssFeeds'])->name('rss.index');
    Route::post('rss-feeds', [ApiTintucController::class, 'createRssFeed'])->name('rss.store');
    Route::delete('rss-feeds/{id}', [ApiTintucController::class, 'deleteRssFeed'])->name('rss.destroy');

    // Widgets
    Route::get('widgets', [ApiTintucController::class, 'getWidgets'])->name('widgets.index');
    Route::post('widgets', [ApiTintucController::class, 'createWidget'])->name('widgets.store');
    Route::delete('widgets/{id}', [ApiTintucController::class, 'deleteWidget'])->name('widgets.destroy');

    // Ad Spaces
    Route::get('ad-spaces', [ApiTintucController::class, 'getAdSpaces'])->name('adspaces.index');
    Route::put('ad-spaces/{id}', [ApiTintucController::class, 'updateAdSpace'])->name('adspaces.update');

    // Gallery
    Route::get('gallery/albums', [ApiTintucController::class, 'getGalleryAlbums'])->name('gallery.albums');
    Route::get('gallery/images', [ApiTintucController::class, 'getGalleryImages'])->name('gallery.images');
    Route::delete('gallery/images/{id}', [ApiTintucController::class, 'deleteGalleryImage'])->name('gallery.images.destroy');

    // Users CRUD
    Route::post('users', [ApiTintucController::class, 'createUser'])->name('users.store');
    Route::put('users/{id}', [ApiTintucController::class, 'updateUser'])->name('users.update');
    Route::delete('users/{id}', [ApiTintucController::class, 'deleteUser'])->name('users.destroy');

    // Cache & Backups
    Route::post('cache/clear', [ApiTintucController::class, 'clearCache'])->name('cache.clear');
    Route::get('backups', [ApiTintucController::class, 'getBackups'])->name('backups.index');

    // Trigger Sync từ Backend sang Tin tức
    Route::post('sync', [ApiTintucController::class, 'syncFromBackend'])->name('sync');
});

