import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/product.dart';

class ProductService {
  static const String baseUrl = 'http://localhost:8000/api';

  // GET: Mengambil daftar produk
  Future<List<Product>> getProducts() async {
    final response = await http.get(
      Uri.parse('$baseUrl/products'),
      headers: {
        'Accept': 'application/json',
      },
    );

    if (response.statusCode == 200) {
      final decoded = jsonDecode(response.body);

      final List<dynamic> items = decoded['data']['items'];

      return items.map((item) => Product.fromJson(item)).toList();
    } else {
      throw Exception('Gagal mengambil produk');
    }
  }

  // POST: Menambahkan produk
  Future<void> addProduct({
    required String name,
    required String description,
    required double price,
    required int stock,
  }) async {
    final response = await http.post(
      Uri.parse('$baseUrl/products'),
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'name': name,
        'description': description,
        'price': price,
        'stock': stock,
      }),
    );

    if (response.statusCode != 201 && response.statusCode != 200) {
      throw Exception('Gagal menambahkan produk: ${response.body}');
    }
  }

  // PUT: Mengubah data produk
  Future<void> updateProduct({
    required int id,
    required String name,
    required String description,
    required double price,
    required int stock,
  }) async {
    final response = await http.patch(
      Uri.parse('$baseUrl/products/$id'),
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'name': name,
        'description': description,
        'price': price,
        'stock': stock,
      }),
    );

    if (response.statusCode != 200) {
      throw Exception('Gagal mengubah produk: ${response.body}');
    }
  }

  // DELETE: Menghapus produk
  Future<void> deleteProduct(int id) async {
    final response = await http.delete(
      Uri.parse('$baseUrl/products/$id'),
      headers: {
        'Accept': 'application/json',
      },
    );

    if (response.statusCode != 200 && response.statusCode != 204) {
      throw Exception('Gagal menghapus produk: ${response.body}');
    }
  }

}
