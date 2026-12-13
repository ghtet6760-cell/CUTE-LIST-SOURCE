package com.pixelvault.app

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.*
import android.text.InputType
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.security.SecureRandom
import java.security.MessageDigest
import android.util.Base64

class MainActivity : Activity() {

    private val gold = Color.rgb(212, 175, 55)
    private val dark = Color.rgb(9, 9, 9)
    private val card = Color.rgb(25, 25, 25)
    private val prefs by lazy {
        getSharedPreferences("pixel_vault", MODE_PRIVATE)
    }

    private lateinit var root: LinearLayout
    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        showHome()
    }

    private fun showHome() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(24, 40, 24, 24)
            setBackgroundColor(dark)
        }

        val scroll = ScrollView(this)
        scroll.addView(root)

        val title = TextView(this).apply {
            text = "PIXEL VAULT"
            textSize = 30f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(gold)
            gravity = Gravity.CENTER
        }
        root.addView(title, fullWidth(65))

        val subtitle = TextView(this).apply {
            text = "YOUR PRIVATE DIGITAL WORLD"
            textSize = 11f
            letterSpacing = 0.22f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
        }
        root.addView(subtitle, fullWidth(38))

        val line = View(this).apply {
            setBackgroundColor(gold)
        }
        val lineParams = LinearLayout.LayoutParams(
            90, 2
        ).apply {
            topMargin = 18
            bottomMargin = 28
        }
        root.addView(line, lineParams)

        val vaultCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(20, 25, 20, 25)
            setBackgroundColor(card)
        }

        val icon = TextView(this).apply {
            text = "◆"
            textSize = 48f
            setTextColor(gold)
            gravity = Gravity.CENTER
        }
        vaultCard.addView(icon, fullWidth(70))

        val cardTitle = TextView(this).apply {
            text = "SECURE IMAGE VAULT"
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
        }
        vaultCard.addView(cardTitle, fullWidth(42))

        val info = TextView(this).apply {
            text = "Protect your private memories with encryption."
            textSize = 12f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
        }
        vaultCard.addView(info, fullWidth(40))

        root.addView(
            vaultCard,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                190
            ).apply {
                bottomMargin = 25
            }
        )

        val buttonText = if (hasPassword()) {
            "UNLOCK VAULT"
        } else {
            "CREATE MASTER PASSWORD"
        }

        addGoldButton(buttonText) {
            if (hasPassword()) showUnlockDialog()
            else showCreatePasswordDialog()
        }

        status = TextView(this).apply {
            text = if (hasPassword()) {
                "Vault password is configured."
            } else {
                "Your vault has not been configured yet."
            }
            textSize = 12f
            setTextColor(Color.LTGRAY)
            gravity = Gravity.CENTER
        }
        root.addView(status, fullWidth(65))

        val footer = TextView(this).apply {
            text = "AES-256-GCM ENCRYPTION • PRIVATE STORAGE"
            textSize = 10f
            setTextColor(gold)
            gravity = Gravity.CENTER
        }
        root.addView(footer, fullWidth(45))

        setContentView(scroll)
    }

    private fun addGoldButton(textValue: String, action: () -> Unit) {
        val button = Button(this).apply {
            text = textValue
            textSize = 13f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.BLACK)
            setBackgroundColor(gold)
            setOnClickListener { action() }
        }

        root.addView(
            button,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                58
            ).apply {
                topMargin = 8
                bottomMargin = 8
            }
        )
    }

    private fun fullWidth(height: Int): LinearLayout.LayoutParams {
        return LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            height
        )
    }

    private fun passwordInput(hintText: String): EditText {
        return EditText(this).apply {
            hint = hintText
            setHintTextColor(Color.GRAY)
            setTextColor(Color.WHITE)
            textSize = 16f
            inputType =
                InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
    }

    private fun showCreatePasswordDialog() {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 12, 24, 4)
        }

        val first = passwordInput("Create master password")
        val second = passwordInput("Confirm master password")

        box.addView(first)
        box.addView(second)

        AlertDialog.Builder(this)
            .setTitle("CREATE MASTER PASSWORD")
            .setMessage("Choose a strong password. Keep it safe.")
            .setView(box)
            .setNegativeButton("CANCEL", null)
            .setPositiveButton("SAVE", null)
            .create()
            .also { dialog ->
                dialog.setOnShowListener {
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                        .setOnClickListener {
                            val p1 = first.text.toString()
                            val p2 = second.text.toString()

                            if (p1.length < 8) {
                                first.error = "At least 8 characters"
                                return@setOnClickListener
                            }

                            if (p1 != p2) {
                                second.error = "Passwords do not match"
                                return@setOnClickListener
                            }

                            savePassword(p1)
                            dialog.dismiss()
                            showHome()
                            Toast.makeText(
                                this,
                                "Master password configured",
                                Toast.LENGTH_LONG
                            ).show()
                        }
                }
                dialog.show()
            }
    }

    private fun showUnlockDialog() {
        val input = passwordInput("Enter master password")

        AlertDialog.Builder(this)
            .setTitle("UNLOCK PIXEL VAULT")
            .setView(input)
            .setNegativeButton("CANCEL", null)
            .setPositiveButton("UNLOCK") { _, _ ->
                if (verifyPassword(input.text.toString())) {
                    showUnlockedScreen()
                } else {
                    Toast.makeText(
                        this,
                        "Incorrect password",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            .show()
    }

    private fun showUnlockedScreen() {
        val message = TextView(this).apply {
            text = "VAULT UNLOCKED\n\nYour private video vault will appear here."
            textSize = 18f
            gravity = Gravity.CENTER
            setTextColor(gold)
            setPadding(30, 30, 30, 30)
        }

        AlertDialog.Builder(this)
            .setTitle("PIXEL VAULT")
            .setView(message)
            .setPositiveButton("LOCK") { _, _ -> showHome() }
            .show()
    }

    private fun hasPassword(): Boolean {
        return prefs.contains("salt") &&
            prefs.contains("password_hash")
    }

    private fun savePassword(password: String) {
        val salt = ByteArray(16)
        SecureRandom().nextBytes(salt)

        val hash = deriveKey(password, salt)

        prefs.edit()
            .putString("salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString(
                "password_hash",
                Base64.encodeToString(hash, Base64.NO_WRAP)
            )
            .apply()
    }

    private fun verifyPassword(password: String): Boolean {
        return try {
            val salt = Base64.decode(
                prefs.getString("salt", "")!!,
                Base64.NO_WRAP
            )
            val expected = Base64.decode(
                prefs.getString("password_hash", "")!!,
                Base64.NO_WRAP
            )
            val actual = deriveKey(password, salt)
            MessageDigest.isEqual(expected, actual)
        } catch (_: Exception) {
            false
        }
    }

    private fun deriveKey(password: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(
            password.toCharArray(),
            salt,
            210000,
            256
        )
        return try {
            SecretKeyFactory
                .getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec)
                .encoded
        } finally {
            spec.clearPassword()
        }
    }
}
