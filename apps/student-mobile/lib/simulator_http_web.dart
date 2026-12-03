// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use

import 'dart:convert';
import 'dart:html' as html;

Future<Map<String, dynamic>> sendSimulatorJson({
  required String method,
  required String url,
  String? bearerToken,
  Map<String, dynamic>? body,
}) async {
  final headers = <String, String>{
    'Accept': 'application/json',
    if (bearerToken != null) 'Authorization': 'Bearer $bearerToken',
    if (body != null) 'Content-Type': 'application/json',
  };

  final request = await html.HttpRequest.request(
    url,
    method: method,
    requestHeaders: headers,
    sendData: body != null ? jsonEncode(body) : null,
  );

  final text = request.responseText ?? '';
  final decoded = jsonDecode(text);
  if (decoded is! Map<String, dynamic>) {
    throw FormatException('Unexpected response (${request.status})');
  }
  return decoded;
}
