<?php
namespace App\Http\Controllers;
use App\Http\Requests\StockRequest;
use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $limit = min(100, max(1, (int) $request->query('limit', 10)));
        $page = Product::orderBy('id')->paginate($limit);
        return $this->success('Daftar produk', [
            'items' => $page->items(),
            'page' => $page->currentPage(),
            'limit' => $page->perPage(),
            'total' => $page->total(),
        ]);
    }
    public function show(Product $product): JsonResponse
    {
        return $this->success('Detail produk', $product);
    }
    public function store(StoreProductRequest $request): JsonResponse
    {
        $product = Product::create($request->validated());
        return $this->success('Produk berhasil dibuat', $product->fresh(), 201);
    }
    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        $product->update($request->validated());
        return $this->success('Produk berhasil diperbarui', $product);
    }
    public function destroy(Product $product): JsonResponse
    {
        $product->delete();
        return $this->success('Produk berhasil dihapus');
    }
    // Kurangi stok secara atomik: aman walau ada 2 checkout bersamaan
    public function reduceStock(StockRequest $request, int $id): JsonResponse
    {
        $quantity = $request->validated('quantity');
        $affected = Product::where('id', $id)
            ->where('stock', '>=', $quantity)
            ->decrement('stock', $quantity);
        if ($affected === 0) {
            if (! Product::whereKey($id)->exists()) {
                return $this->error('Produk tidak ditemukan', 404);
            }
            return $this->error('Stok tidak cukup', 409);
        }
        return $this->success('Stok berhasil dikurangi', Product::find($id));
    }
    // Kembalikan stok kalau checkout gagal
    public function restoreStock(StockRequest $request, Product $product): JsonResponse
    {
        $product->increment('stock', $request->validated('quantity'));
        return $this->success('Stok berhasil dikembalikan', $product->fresh());
    }
}