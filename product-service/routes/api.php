<?php
use App\Http\Controllers\ProductController;
use Illuminate\Support\Facades\Route;
Route::get('/products', [ProductController::class, 'index']);
Route::post('/products', [ProductController::class, 'store']);
Route::get('/products/{product}', [ProductController::class, 'show'])->whereNumber('product');
Route::patch('/products/{product}', [ProductController::class, 'update'])->whereNumber('product');
Route::delete('/products/{product}', [ProductController::class, 'destroy'])->whereNumber('product');
Route::post('/products/{id}/reduce-stock', [ProductController::class, 'reduceStock'])->whereNumber('id');
Route::post('/products/{product}/restore-stock', [ProductController::class, 'restoreStock'])->whereNumber('product');