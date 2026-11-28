import javacard.framework.APDU;
import javacard.framework.Applet;
import javacard.framework.ISO7816;
import javacard.framework.ISOException;
import javacard.framework.OwnerPIN;
import javacard.security.ECPublicKey;
import javacard.security.KeyPair;
import javacard.security.Signature;

/** Feasibility probe with private INS values; not the production APDU contract. */
public final class ProbeApplet extends Applet {
    private static final byte CLA_PROBE = (byte) 0x80;
    private static final byte INS_VERIFY = (byte) 0x70;
    private static final byte INS_GET_PUBLIC = (byte) 0x71;
    private static final byte INS_SIGN = (byte) 0x72;
    private final OwnerPIN pin;
    private final KeyPair keyPair;
    private final Signature signer;

    private ProbeApplet(byte[] installData, short offset, byte length) {
        if (length < 4 || length > 8) ISOException.throwIt(ISO7816.SW_WRONG_LENGTH);
        pin = new OwnerPIN((byte) 3, (byte) 8);
        pin.update(installData, offset, length);
        keyPair = new KeyPair(KeyPair.ALG_EC_FP, (short) 256);
        keyPair.genKeyPair();
        signer = Signature.getInstance(Signature.ALG_ECDSA_SHA_256, false);
        register();
    }

    public static void install(byte[] installData, short offset, byte length) {
        new ProbeApplet(installData, offset, length);
    }

    @Override
    public void process(APDU apdu) {
        if (selectingApplet()) return;
        byte[] buffer = apdu.getBuffer();
        if (buffer[ISO7816.OFFSET_CLA] != CLA_PROBE) ISOException.throwIt(ISO7816.SW_CLA_NOT_SUPPORTED);
        byte instruction = buffer[ISO7816.OFFSET_INS];
        if (instruction == INS_VERIFY) {
            short length = apdu.setIncomingAndReceive();
            if (length < 4 || length > 8) ISOException.throwIt(ISO7816.SW_WRONG_LENGTH);
            if (!pin.check(buffer, ISO7816.OFFSET_CDATA, (byte) length)) ISOException.throwIt(ISO7816.SW_SECURITY_STATUS_NOT_SATISFIED);
            return;
        }
        if (instruction == INS_GET_PUBLIC) {
            short length = ((ECPublicKey) keyPair.getPublic()).getW(buffer, (short) 0);
            apdu.setOutgoingAndSend((short) 0, length);
            return;
        }
        if (instruction == INS_SIGN) {
            if (!pin.isValidated()) ISOException.throwIt(ISO7816.SW_SECURITY_STATUS_NOT_SATISFIED);
            short length = apdu.setIncomingAndReceive();
            if (length <= 0 || length > 100) ISOException.throwIt(ISO7816.SW_WRONG_LENGTH);
            signer.init(keyPair.getPrivate(), Signature.MODE_SIGN);
            short outLength = signer.sign(buffer, ISO7816.OFFSET_CDATA, length, buffer, (short) 0);
            apdu.setOutgoingAndSend((short) 0, outLength);
            return;
        }
        ISOException.throwIt(ISO7816.SW_INS_NOT_SUPPORTED);
    }
}
