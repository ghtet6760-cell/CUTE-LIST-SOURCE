package com.pixelvault.app

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.security.SecureRandom

object VaultCrypto {

    private const val IV_SIZE = 12
    private const val TAG_SIZE = 128
    private const val BUFFER_SIZE = 64 * 1024

    fun encrypt(
        input: InputStream,
        target: File,
        key: SecretKey
    ) {
        val iv = ByteArray(IV_SIZE)
        SecureRandom().nextBytes(iv)

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.ENCRYPT_MODE,
            key,
            GCMParameterSpec(TAG_SIZE, iv)
        )

        val temp = File(target.absolutePath + ".part")
        temp.parentFile?.mkdirs()

        try {
            input.use { source ->
                FileOutputStream(temp).use { output ->
                    output.write(iv)

                    val buffer = ByteArray(BUFFER_SIZE)
                    while (true) {
                        val count = source.read(buffer)
                        if (count == -1) break

                        val encrypted = cipher.update(buffer, 0, count)
                        if (encrypted != null) {
                            output.write(encrypted)
                        }
                    }

                    output.write(cipher.doFinal())
                    output.fd.sync()
                }
            }

            if (target.exists() && !target.delete()) {
                throw IllegalStateException("Cannot replace target file")
            }

            if (!temp.renameTo(target)) {
                throw IllegalStateException("Cannot save encrypted file")
            }
        } catch (error: Exception) {
            temp.delete()
            throw error
        }
    }

    fun decrypt(
        encryptedFile: File,
        target: File,
        key: SecretKey
    ) {
        val temp = File(target.absolutePath + ".part")
        temp.parentFile?.mkdirs()

        try {
            FileInputStream(encryptedFile).use { input ->
                val iv = ByteArray(IV_SIZE)
                var offset = 0

                while (offset < IV_SIZE) {
                    val count = input.read(iv, offset, IV_SIZE - offset)
                    if (count == -1) {
                        throw IllegalArgumentException("Invalid encrypted file")
                    }
                    offset += count
                }

                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.DECRYPT_MODE,
                    key,
                    GCMParameterSpec(TAG_SIZE, iv)
                )

                FileOutputStream(temp).use { output ->
                    val buffer = ByteArray(BUFFER_SIZE)

                    while (true) {
                        val count = input.read(buffer)
                        if (count == -1) break

                        val plain = cipher.update(buffer, 0, count)
                        if (plain != null) {
                            output.write(plain)
                        }
                    }

                    // Authentication tag is checked here.
                    output.write(cipher.doFinal())
                    output.fd.sync()
                }
            }

            if (target.exists() && !target.delete()) {
                throw IllegalStateException("Cannot replace target file")
            }

            if (!temp.renameTo(target)) {
                throw IllegalStateException("Cannot save decrypted file")
            }
        } catch (error: Exception) {
            temp.delete()
            throw error
        }
    }
}
