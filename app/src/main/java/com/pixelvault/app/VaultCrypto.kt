package com.pixelvault.app

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

object VaultCrypto {
    private const val IV_SIZE = 12
    private const val TAG_BITS = 128
    private const val BUFFER_SIZE = 64 * 1024
    private val MAGIC = byteArrayOf(0x50, 0x56, 0x4C, 0x54, 0x01) // PVLT + format v1

    fun encrypt(input: InputStream, target: File, key: SecretKey) {
        val iv = ByteArray(IV_SIZE).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(TAG_BITS, iv))

        val temp = File(target.parentFile, target.name + ".part")
        temp.parentFile?.mkdirs()
        try {
            input.use { source ->
                FileOutputStream(temp).use { output ->
                    output.write(MAGIC)
                    output.write(iv)
                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        val count = source.read(buffer)
                        if (count < 0) break
                        if (count == 0) continue
                        cipher.update(buffer, 0, count)?.let { output.write(it) }
                    }
                    output.write(cipher.doFinal())
                    output.fd.sync()
                }
            }
            if (target.exists() && !target.delete()) {
                throw IllegalStateException("Could not replace encrypted file")
            }
            if (!temp.renameTo(target)) {
                throw IllegalStateException("Could not finalize encrypted file")
            }
        } catch (e: Exception) {
            temp.delete()
            throw e
        }
    }

    fun decrypt(encryptedFile: File, target: File, key: SecretKey) {
        val temp = File(target.parentFile, target.name + ".part")
        temp.parentFile?.mkdirs()
        try {
            FileInputStream(encryptedFile).use { input ->
                val header = ByteArray(MAGIC.size + IV_SIZE)
                readFully(input, header)
                for (i in MAGIC.indices) {
                    if (header[i] != MAGIC[i]) {
                        throw IllegalArgumentException("Unsupported or damaged vault file")
                    }
                }
                val iv = header.copyOfRange(MAGIC.size, header.size)
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, iv))

                FileOutputStream(temp).use { output ->
                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        if (count == 0) continue
                        cipher.update(buffer, 0, count)?.let { output.write(it) }
                    }
                    // GCM authentication is verified by doFinal before the temp file is accepted.
                    output.write(cipher.doFinal())
                    output.fd.sync()
                }
            }
            if (target.exists() && !target.delete()) {
                throw IllegalStateException("Could not replace temporary file")
            }
            if (!temp.renameTo(target)) {
                throw IllegalStateException("Could not finalize decrypted file")
            }
        } catch (e: Exception) {
            temp.delete()
            target.delete()
            throw e
        }
    }

    private fun readFully(input: InputStream, bytes: ByteArray) {
        var offset = 0
        while (offset < bytes.size) {
            val count = input.read(bytes, offset, bytes.size - offset)
            if (count < 0) throw IllegalArgumentException("Incomplete vault file")
            if (count == 0) continue
            offset += count
        }
    }
}
