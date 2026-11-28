import com.licel.jcardsim.smartcardio.CardSimulator;
import com.licel.jcardsim.utils.AIDUtil;
import javacard.framework.AID;
import javax.smartcardio.CommandAPDU;
import javax.smartcardio.ResponseAPDU;
import java.util.Base64;
import java.util.Arrays;

/** Runs the probe in jCardSim, exposing public material only. */
public final class ProbeRunner {
    public static void main(String[] args) {
        CardSimulator simulator = new CardSimulator();
        AID aid = AIDUtil.create("A00000000101");
        byte[] testPin = new byte[] { '2', '4', '6', '8' };
        simulator.installApplet(aid, ProbeApplet.class, testPin, (short) 0, (byte) testPin.length);
        if (!simulator.selectApplet(aid)) throw new IllegalStateException("select failed");
        byte[] payload = "ssc-jcardsim-poc-v1".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x72, 0, 0, payload)), 0x6982);
        expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x70, 0, 0, testPin)), 0x9000);
        ResponseAPDU publicResponse = simulator.transmitCommand(new CommandAPDU(0x80, 0x71, 0, 0));
        expect(publicResponse, 0x9000);
        ResponseAPDU signatureResponse = simulator.transmitCommand(new CommandAPDU(0x80, 0x72, 0, 0, payload));
        expect(signatureResponse, 0x9000);
        if (publicResponse.getData().length != 65) throw new IllegalStateException("Expected uncompressed P-256 point");
        simulator.reset();
        if (!simulator.selectApplet(aid)) throw new IllegalStateException("reselect failed");
        expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x72, 0, 0, payload)), 0x6982);
        ResponseAPDU afterReset = simulator.transmitCommand(new CommandAPDU(0x80, 0x71, 0, 0));
        expect(afterReset, 0x9000);
        if (!Arrays.equals(publicResponse.getData(), afterReset.getData())) {
            throw new IllegalStateException("Public key changed after simulator reset");
        }
        byte[] wrongPin = new byte[] { '0', '0', '0', '0' };
        for (int attempt = 0; attempt < 3; attempt++) {
            expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x70, 0, 0, wrongPin)), 0x6982);
        }
        expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x70, 0, 0, testPin)), 0x6982);
        expect(simulator.transmitCommand(new CommandAPDU(0x80, 0x72, 0, 0, payload)), 0x6982);
        System.out.println(Base64.getEncoder().encodeToString(publicResponse.getData()));
        System.out.println(Base64.getEncoder().encodeToString(signatureResponse.getData()));
    }

    private static void expect(ResponseAPDU response, int expectedStatus) {
        if (response.getSW() != expectedStatus) {
            throw new IllegalStateException("APDU status mismatch: expected " + Integer.toHexString(expectedStatus)
                    + ", got " + Integer.toHexString(response.getSW()));
        }
    }
}
