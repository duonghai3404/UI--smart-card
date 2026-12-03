import 'dart:convert';
import 'dart:io';

Future<Map<String, dynamic>> sendSimulatorJson({
  required String method,
  required String url,
  String? bearerToken,
  Map<String, dynamic>? body,
}) async {
  final client = HttpClient();
  try {
    final uri = Uri.parse(url);
    final request = await client.openUrl(method, uri);
    request.headers.set(HttpHeaders.acceptHeader, 'application/json');
    if (bearerToken != null) {
      request.headers.set(HttpHeaders.authorizationHeader, 'Bearer $bearerToken');
    }
    if (body != null) {
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode(body));
    }
    final response = await request.close();
    final text = await response.transform(utf8.decoder).join();
    final decoded = jsonDecode(text);
    if (decoded is! Map<String, dynamic>) {
      throw FormatException('Unexpected response (${response.statusCode})');
    }
    return decoded;
  } finally {
    client.close();
  }
}
