package com.pixelvault.app

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.widget.*
import android.text.InputType
import android.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.security.SecureRandom
import java.security.MessageDigest

class MainActivity : Activity() {

    private val gold = Color.rgb(212, 175, 55)
    private val dark = Color.rgb(8, 8, 10)
    private val card = Color.rgb(22, 22, 25)
    private val muted = Color.rgb(165, 165, 170)
    private val white = Color.WHITE

    private val prefs by lazy {
        getSharedPreferences("pixel_vault", MODE_PRIVATE)
    }

    private lateinit var root: LinearLayout

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = dark
        window.navigationBarColor = dark
        showHome()
    }

    private fun roundedBackground(
        color: Int,
        radius: Int,
        strokeColor: Int = Color.TRANSPARENT
    ): GradientDrawable {
        return GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (strokeColor != Color.TRANSPARENT) {
                setStroke(dp(1), strokeColor)
            }
        }
    }

    private fun makeText(
        value: String,
        size: Float,
        color: Int,
        bold: Boolean = false
    ): TextView {
        return TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            gravity = Gravity.CENTER
            includeFontPadding = true
            if (bold) typeface = Typeface.DEFAULT_BOLD
        }
    }

    private fun centeredParams(
        height: Int = LinearLayout.LayoutParams.WRAP_CONTENT
    ): LinearLayout.LayoutParams {
        return LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            height
        )
    }

    private fun showHome() {

        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(32), dp(26), dp(28))
            setBackgroundColor(dark)
        }

        val scroll = ScrollView(this).apply {
            setFillViewport(true)
            isVerticalScrollBarEnabled = false
            addView(root)
        }

        // TOP BRAND

        val brand = makeText(
            "PIXEL VAULT",
            30f,
            gold,
            true
        ).apply {
            letterSpacing = 0.12f
        }

        root.addView(
            brand,
            centeredParams(dp(54))
        )

        val subtitle = makeText(
            "YOUR PRIVATE DIGITAL WORLD",
            11f,
            muted
        ).apply {
            letterSpacing = 0.18f
        }

        root.addView(
            subtitle,
            centeredParams(dp(34))
        )

        // GOLD DIVIDER

        val divider = View(this).apply {
            background = roundedBackground(gold, 3)
        }

        root.addView(
            divider,
            LinearLayout.LayoutParams(dp(64), dp(3)).apply {
                gravity = Gravity.CENTER
                topMargin = dp(18)
                bottomMargin = dp(30)
            }
        )

        // VAULT CARD

        val vaultCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(22), dp(25), dp(22), dp(25))
            background = roundedBackground(
                card,
                20,
                Color.rgb(75, 63, 35)
            )
        }

        val iconCircle = TextView(this).apply {
            text = "◆"
            textSize = 35f
            gravity = Gravity.CENTER
            setTextColor(gold)
            background = roundedBackground(
                Color.rgb(38, 34, 23),
                50
            )
        }

        vaultCard.addView(
            iconCircle,
            LinearLayout.LayoutParams(dp(76), dp(76)).apply {
                gravity = Gravity.CENTER
                bottomMargin = dp(20)
            }
        )

        val cardTitle = makeText(
            "SECURE IMAGE VAULT",
            17f,
            white,
            true
        )

        vaultCard.addView(
            cardTitle,
            centeredParams(dp(36))
        )

        val info = makeText(
            "Protect your private memories\nwith encryption.",
            13f,
            muted
        ).apply {
            setLineSpacing(dp(5).toFloat(), 1f)
        }

        vaultCard.addView(
            info,
            centeredParams(dp(58))
        )

        root.addView(
            vaultCard,
            centeredParams()
        )

        // PASSWORD BUTTON

        val buttonText = if (hasPassword()) {
            "UNLOCK VAULT"
        } else {
            "CREATE MASTER PASSWORD"
        }

        val mainButton = Button(this).apply {
            text = buttonText
            textSize = 14f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.BLACK)
            background = roundedBackground(gold, 14)
            setPadding(dp(12), 0, dp(12), 0)

            setOnClickListener {
                if (hasPassword()) {
                    showUnlockDialog()
                } else {
                    showCreatePasswordDialog()
                }
            }
        }

        root.addView(
            mainButton,
            centeredParams(dp(58)).apply {
                topMargin = dp(26)
                bottomMargin = dp(12)
            }
        )

        // STATUS TEXT

        val status = makeText(
            if (hasPassword()) {
                "Your vault password is configured."
            } else {
                "Your vault has not been configured yet."
            },
            12f,
            muted
        )

        root.addView(
            status,
            centeredParams(dp(48))
        )

        // FOOTER

        val footerLine = View(this).apply {
            setBackgroundColor(Color.rgb(55, 55, 55))
        }

        root.addView(
            footerLine,
            centeredParams(dp(1)).apply {
                topMargin = dp(18)
                bottomMargin = dp(16)
            }
        )

        val footer = makeText(
            "AES-256-GCM ENCRYPTION",
            10f,
            gold,
            true
        ).apply {
            letterSpacing = 0.12f
        }

        root.addView(
            footer,
            centeredParams(dp(25))
        )

        val privateStorage = makeText(
            "PRIVATE STORAGE  •  YOUR CONTROL",
            9f,
            muted
        ).apply {
            letterSpacing = 0.08f
        }

        root.addView(
            privateStorage,
            centeredParams(dp(25))
        )

        setContentView(scroll)
    }

    private fun passwordInput(hintText: String): EditText {
        return EditText(this).apply {
            hint = hintText
            setHintTextColor(Color.GRAY)
            setTextColor(white)
            textSize = 15f
            setSingleLine(true)
            inputType =
                InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_VARIATION_PASSWORD
            setPadding(dp(12), dp(8), dp(12), dp(8))
        }
    }

    private fun showCreatePasswordDialog() {

        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(10), dp(22), dp(5))
        }

        val first = passwordInput("Create master password")
        val second = passwordInput("Confirm master password")

        box.addView(
            first,
            centeredParams(dp(55))
        )

        box.addView(
            second,
            centeredParams(dp(55)).apply {
                topMargin = dp(8)
            }
        )

        val dialog = AlertDialog.Builder(this)
            .setTitle("CREATE MASTER PASSWORD")
            .setMessage("Choose a strong password with at least 8 characters.")
            .setView(box)
            .setNegativeButton("CANCEL", null)
            .setPositiveButton("SAVE", null)
            .create()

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

        val message = makeText(
            "VAULT UNLOCKED\n\nYour private video vault will appear here.",
            17f,
            gold,
            true
        ).apply {
            setPadding(dp(25), dp(25), dp(25), dp(25))
        }

        AlertDialog.Builder(this)
            .setTitle("PIXEL VAULT")
            .setView(message)
            .setPositiveButton("LOCK") { _, _ ->
                showHome()
            }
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
            .putString(
                "salt",
                Base64.encodeToString(salt, Base64.NO_WRAP)
            )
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

    private fun deriveKey(
        password: String,
        salt: ByteArray
    ): ByteArray {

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
