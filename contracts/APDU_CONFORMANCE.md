# APDU conformance review — pending protocol approval

Source: [Java Card Design](../docs/reference/java-card-design.md), sections 5.11 and 9. This is a review artifact; it does not define a final wire protocol.

| Field of `SIGN_TRANSACTION` signed payload | Bytes |
| --- | ---: |
| protocolVersion | 1 |
| paymentId | 16 |
| cardId | 16 |
| amount | 8 |
| currency | 3 |
| merchantCodeHash | 32 |
| challenge | 32 |
| expiresAt | 8 |
| Applet-generated counter | 4 |
| **Total signed payload** | **120** |
| **Command input excluding counter** | **116** |

The source explicitly says the caller does not send the counter, then shows command header `80 50 00 00 78`, whose `Lc=0x78` means 120 bytes. This disagrees with the 116-byte input calculation. ADR-017 blocks command implementation until the protocol owner approves the exact bytes, including whether a caller-provided counter is rejected and which status word is returned.

Other fixed source rules that can be used in later conformance vectors: proprietary CLA `0x80`, short APDU, protocol version `0x01`, big-endian integers, standard 16-byte UUID order, UTF-8 strings, Unix epoch seconds in the binary payload, and response signature encoding `r || s` with 32 bytes per integer. Runtime support and DER-to-raw conversion remain prototype gates under ADR-003/004. Never treat a Java SE crypto test as proof of Java Card or jCardSim behavior.

Before implementation, add reviewed positive and negative vectors for all fields, malformed lengths, counter exhaustion and replay, signed-context tampering, and signature encoding. The test vectors must be shared by Applet, simulator, and Backend verification.
