package com.pixelvault.app

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import android.text.InputType
import android.util.Base64
import android.content.Intent
import android.provider.OpenableColumns
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import java.security.SecureRandom
import java.security.MessageDigest
import java.io.File
import java.io.InputStream

class MainActivity : Activity() {
    private val gold = Color.rgb(212, 175, 55)
    private val dark = Color.rgb(8, 8, 10)
    private val card = Color.rgb(22, 22, 25)
    private val muted = Color.rgb(165, 165, 170)
    private val white = Color.WHITE
    private val prefs by lazy { getSharedPreferences("pixel_vault", MODE_PRIVATE) }
    private lateinit var store: VaultStore
    private lateinit var chatStore: ChatStore
    private var vaultKey: SecretKey? = null
    private var selectedCoverId: String? = null
    private var replaceVideoId: String? = null
    private var pickerAction = PICK_NONE
    private var playbackFile: File? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = dark
        window.navigationBarColor = dark
        store = VaultStore(this)
        chatStore = ChatStore(this)
        cleanPlaybackCache()
        showHome()
    }

    override fun onDestroy() {
        clearKey()
        super.onDestroy()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun bg(color: Int, radius: Int, stroke: Int = Color.TRANSPARENT): GradientDrawable =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius).toFloat()
            if (stroke != Color.TRANSPARENT) setStroke(dp(1), stroke)
        }

    private fun text(value: String, size: Float, color: Int, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            gravity = Gravity.CENTER
            if (bold) typeface = Typeface.DEFAULT_BOLD
        }

    private fun params(height: Int = ViewGroup.LayoutParams.WRAP_CONTENT) =
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, height)

    private fun makeButton(label: String, onClick: () -> Unit): Button =
        Button(this).apply {
            text = label
            textSize = 14f
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.BLACK)
            background = bg(gold, 12)
            setOnClickListener { onClick() }
        }

    private fun showHome() {
        clearKey()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(26), dp(28), dp(26), dp(28))
            setBackgroundColor(dark)
        }
        val scroll = ScrollView(this).apply {
            setFillViewport(true)
            isVerticalScrollBarEnabled = false
            addView(root)
        }
        root.addView(text("PIXEL VAULT", 30f, gold, true), params(dp(58)))
        root.addView(text("YOUR PRIVATE DIGITAL WORLD", 11f, muted), params(dp(34)))
        val divider = View(this).apply { background = bg(gold, 3) }
        root.addView(divider, LinearLayout.LayoutParams(dp(64), dp(3)).apply {
            gravity = Gravity.CENTER
            topMargin = dp(20)
            bottomMargin = dp(28)
        })
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(22), dp(24), dp(22), dp(24))
            background = bg(card, 20, Color.rgb(75, 63, 35))
        }
        panel.addView(text("◆", 38f, gold, true), params(dp(66)))
        panel.addView(text("SECURE IMAGE & VIDEO VAULT", 16f, white, true), params(dp(42)))
        panel.addView(text("Store private videos behind your master password.", 13f, muted), params(dp(52)))
        root.addView(panel, params())
        root.addView(makeButton(if (hasPassword()) "UNLOCK VAULT" else "CREATE MASTER PASSWORD") {
            if (hasPassword()) showUnlockDialog() else showCreatePasswordDialog()
        }, params(dp(56)).apply { topMargin = dp(26) })
        root.addView(text(if (hasPassword()) "Your vault is configured." else "Your vault is not configured yet.", 12f, muted), params(dp(48)))
        root.addView(text("AES-256-GCM • PRIVATE APP STORAGE", 10f, gold, true), params(dp(34)))
        setContentView(scroll)
    }

    private fun passwordInput(hintText: String): EditText = EditText(this).apply {
        hint = hintText
        setHintTextColor(Color.GRAY)
        setTextColor(white)
        textSize = 15f
        setSingleLine(true)
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        setPadding(dp(12), dp(8), dp(12), dp(8))
    }

    private fun showCreatePasswordDialog() {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(8), dp(22), dp(4))
        }
        val first = passwordInput("Create master password")
        val second = passwordInput("Confirm master password")
        box.addView(first, params(dp(54)))
        box.addView(second, params(dp(54)))
        val dialog = AlertDialog.Builder(this)
            .setTitle("CREATE MASTER PASSWORD")
            .setMessage("Use at least 8 characters. Do not share it.")
            .setView(box)
            .setNegativeButton("CANCEL", null)
            .setPositiveButton("SAVE", null)
            .create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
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
                try {
                    savePassword(p1)
                    initializeEncryptionKey(p1)
                    dialog.dismiss()
                    showVault()
                } catch (e: Exception) {
                    toast("Could not configure vault: ${e.message}")
                }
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
                val password = input.text.toString()
                if (verifyPassword(password)) {
                    try {
                        initializeEncryptionKey(password)
                        showVault()
                    } catch (e: Exception) {
                        clearKey()
                        toast("Unable to unlock encryption key")
                    }
                } else {
                    toast("Incorrect password")
                }
            }
            .show()
    }

    private fun showVault() {
        val key = vaultKey
        if (key == null) {
            showHome()
            return
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            setBackgroundColor(dark)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(text("PIXEL VAULT", 21f, gold, true), LinearLayout.LayoutParams(0, dp(48), 1f))
        header.addView(makeButton("LOCK") { showHome() }, LinearLayout.LayoutParams(dp(90), dp(44)))
        root.addView(header, params(dp(52)))
        root.addView(text("PRIVATE IMAGE COVERS", 13f, muted, true), params(dp(42)))
        root.addView(makeButton("+ ADD JPG COVER") {
            pickerAction = PICK_COVER
            openPicker("image/jpeg")
        }, params(dp(50)))
        root.addView(makeButton("PRIVATE CHAT  •  OPEN MESSAGES") {
            showChat()
        }, params(dp(50)).apply { topMargin = dp(10) })
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        store.listCovers().forEach { cover ->
            val item = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12), dp(10), dp(12), dp(10))
                background = bg(card, 14, Color.rgb(65, 55, 34))
            }
            val image = ImageView(this).apply {
                setImageURI(Uri.fromFile(File(filesDir, "pixel_vault_data/covers/${cover.imageName}")))
                scaleType = ImageView.ScaleType.CENTER_CROP
            }
            item.addView(image, LinearLayout.LayoutParams(dp(66), dp(66)))
            val info = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(12), 0, dp(8), 0)
            }
            info.addView(text(cover.title, 15f, white, true), params(dp(30)))
            info.addView(text("${cover.videos.size}/30 videos", 12f, muted), params(dp(25)))
            item.addView(info, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            item.setOnClickListener { showCover(cover.id) }
            list.addView(item, params().apply { topMargin = dp(10) })
        }
        if (store.listCovers().isEmpty()) {
            list.addView(text("No covers yet. Add a JPG image to begin.", 13f, muted), params(dp(90)))
        }
        val scroll = ScrollView(this).apply { addView(list) }
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f).apply { topMargin = dp(12) })
        setContentView(root)
    }


    private fun showChat() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(14))
            setBackgroundColor(dark)
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(
            text("PRIVATE CHAT", 20f, gold, true),
            LinearLayout.LayoutParams(0, dp(48), 1f)
        )
        header.addView(makeButton("BACK") { showVault() }, LinearLayout.LayoutParams(dp(84), dp(44)))
        root.addView(header, params(dp(52)))
        root.addView(
            text("Messages are stored on this phone only", 11f, muted),
            params(dp(28))
        )

        val messageList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(4), dp(8), dp(4), dp(8))
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(messageList)
        }
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))

        fun refreshMessages() {
            messageList.removeAllViews()
            val messages = chatStore.list()
            if (messages.isEmpty()) {
                messageList.addView(
                    text("No messages yet. Send your first message below.", 13f, muted),
                    params(dp(90))
                )
            }
            messages.forEach { message ->
                val bubble = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dp(12), dp(8), dp(12), dp(8))
                    background = bg(card, 14, gold)
                }
                bubble.addView(
                    TextView(this).apply {
                        text = message.body
                        textSize = 15f
                        setTextColor(white)
                    },
                    params()
                )
                val footer = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                }
                val date = java.text.SimpleDateFormat(
                    "dd MMM  HH:mm",
                    java.util.Locale.getDefault()
                ).format(java.util.Date(message.time))
                footer.addView(
                    text(date, 10f, muted),
                    LinearLayout.LayoutParams(0, dp(24), 1f)
                )
                footer.addView(
                    makeButton("DELETE") {
                        chatStore.delete(message.id)
                        refreshMessages()
                    },
                    LinearLayout.LayoutParams(dp(82), dp(36))
                )
                bubble.addView(footer)
                messageList.addView(
                    bubble,
                    LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        bottomMargin = dp(10)
                    }
                )
            }
            scroll.post { scroll.fullScroll(View.FOCUS_DOWN) }
        }

        val composer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val input = EditText(this).apply {
            hint = "Write a message..."
            setHintTextColor(muted)
            setTextColor(white)
            textSize = 15f
            maxLines = 3
            setPadding(dp(12), dp(8), dp(12), dp(8))
            background = bg(card, 12, gold)
        }
        composer.addView(input, LinearLayout.LayoutParams(0, dp(52), 1f))
        composer.addView(
            makeButton("SEND") {
                val message = input.text.toString()
                if (message.isNotBlank()) {
                    chatStore.send(message)
                    input.text.clear()
                    refreshMessages()
                }
            },
            LinearLayout.LayoutParams(dp(82), dp(48)).apply {
                leftMargin = dp(8)
            }
        )
        root.addView(composer, params(dp(58)))
        setContentView(root)
        refreshMessages()
    }

    private fun showCover(coverId: String) {
        selectedCoverId = coverId
        val cover = store.listCovers().firstOrNull { it.id == coverId } ?: run {
            showVault()
            return
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            setBackgroundColor(dark)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        header.addView(makeButton("BACK") { showVault() }, LinearLayout.LayoutParams(dp(86), dp(44)))
        header.addView(text(cover.title, 18f, gold, true), LinearLayout.LayoutParams(0, dp(48), 1f))
        header.addView(makeButton("LOCK") { showHome() }, LinearLayout.LayoutParams(dp(82), dp(44)))
        root.addView(header, params(dp(52)))
        val image = ImageView(this).apply {
            setImageURI(Uri.fromFile(File(filesDir, "pixel_vault_data/covers/${cover.imageName}")))
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = bg(card, 16)
        }
        root.addView(image, params(dp(150)).apply { topMargin = dp(8) })
        root.addView(makeButton("+ ADD VIDEO") {
            replaceVideoId = null
            pickerAction = PICK_ADD_VIDEO
            openPicker("video/*")
        }, params(dp(50)).apply { topMargin = dp(12) })
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        cover.videos.forEachIndexed { index, video ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(12), dp(8), dp(12), dp(8))
                background = bg(card, 12)
            }
            row.addView(text("${index + 1}. ${video.displayName}", 13f, white, true), params(dp(34)))
            val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
            actions.addView(makeButton("PLAY") { playVideo(video) }, LinearLayout.LayoutParams(0, dp(42), 1f))
            actions.addView(makeButton("REPLACE") {
                replaceVideoId = video.id
                pickerAction = PICK_REPLACE_VIDEO
                openPicker("video/*")
            }, LinearLayout.LayoutParams(0, dp(42), 1f).apply { leftMargin = dp(6) })
            actions.addView(makeButton("DELETE") {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage("Delete this encrypted vault copy? The original Gallery file will not be deleted.")
                    .setNegativeButton("CANCEL", null)
                    .setPositiveButton("DELETE") { _, _ ->
                        store.deleteVideo(coverId, video.id)
                        showCover(coverId)
                    }.show()
            }, LinearLayout.LayoutParams(0, dp(42), 1f).apply { leftMargin = dp(6) })
            row.addView(actions, params(dp(46)))
            list.addView(row, params().apply { topMargin = dp(9) })
        }
        if (cover.videos.isEmpty()) list.addView(text("No videos in this cover yet.", 13f, muted), params(dp(70)))
        root.addView(ScrollView(this).apply { addView(list) }, LinearLayout.LayoutParams(-1, 0, 1f).apply { topMargin = dp(12) })
        root.addView(makeButton("DELETE COVER") {
            AlertDialog.Builder(this)
                .setMessage("Delete this cover and its encrypted vault videos? Original files stay untouched.")
                .setNegativeButton("CANCEL", null)
                .setPositiveButton("DELETE") { _, _ ->
                    store.deleteCover(coverId)
                    showVault()
                }.show()
        }, params(dp(46)).apply { topMargin = dp(10) })
        setContentView(root)
    }

    private fun openPicker(mime: String) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mime
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        try {
            startActivityForResult(intent, REQUEST_PICK)
        } catch (_: Exception) {
            toast("No compatible file picker is available")
        }
    }

    @Deprecated("Deprecated by Android; retained for broad native compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_PICK || resultCode != Activity.RESULT_OK) return
        val uri = data?.data ?: return
        try {
            when (pickerAction) {
                PICK_COVER -> {
                    val title = queryDisplayName(uri).substringBeforeLast('.', queryDisplayName(uri))
                    contentResolver.openInputStream(uri)?.use {
                        store.addCover(it, title)
                    } ?: throw IllegalStateException("Cannot read selected image")
                    showVault()
                    toast("JPG cover imported")
                }
                PICK_ADD_VIDEO -> {
                    val coverId = selectedCoverId ?: throw IllegalStateException("No cover selected")
                    val name = queryDisplayName(uri)
                    val key = vaultKey ?: throw IllegalStateException("Vault is locked")
                    contentResolver.openInputStream(uri)?.use {
                        store.addVideo(coverId, it, name, key)
                    } ?: throw IllegalStateException("Cannot read selected video")
                    showCover(coverId)
                    toast("Video encrypted and saved")
                }
                PICK_REPLACE_VIDEO -> {
                    val coverId = selectedCoverId ?: throw IllegalStateException("No cover selected")
                    val videoId = replaceVideoId ?: throw IllegalStateException("No video selected")
                    val name = queryDisplayName(uri)
                    val key = vaultKey ?: throw IllegalStateException("Vault is locked")
                    contentResolver.openInputStream(uri)?.use {
                        store.replaceVideo(coverId, videoId, it, name, key)
                    } ?: throw IllegalStateException("Cannot read selected video")
                    replaceVideoId = null
                    showCover(coverId)
                    toast("Video replaced and encrypted")
                }
            }
        } catch (e: Exception) {
            toast("Operation failed: ${e.message ?: "Unknown error"}")
        } finally {
            pickerAction = PICK_NONE
        }
    }

    private fun queryDisplayName(uri: Uri): String {
        var result = uri.lastPathSegment ?: "Imported file"
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (index >= 0) result = cursor.getString(index) ?: result
            }
        }
        return result
    }

    private fun playVideo(video: VaultVideo) {
        val key = vaultKey ?: run {
            toast("Vault is locked")
            return
        }
        try {
            playbackFile?.delete()
            val file = store.createPlaybackFile(video, key, cacheDir)
            playbackFile = file
            val player = VideoView(this).apply {
                setVideoPath(file.absolutePath)
                setMediaController(MediaController(this@MainActivity).also { it.setAnchorView(this) })
            }
            val dialog = AlertDialog.Builder(this)
                .setTitle(video.displayName)
                .setView(player)
                .setNegativeButton("CLOSE", null)
                .create()
            dialog.setOnDismissListener {
                player.stopPlayback()
                file.delete()
                if (playbackFile == file) playbackFile = null
            }
            dialog.show()
            dialog.window?.setLayout(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(340)
            )
            player.setOnPreparedListener { it.isLooping = false; player.start() }
            player.setOnCompletionListener { dialog.dismiss() }
        } catch (e: Exception) {
            playbackFile?.delete()
            playbackFile = null
            toast("Could not play video: ${e.message}")
        }
    }

    private fun cleanPlaybackCache() {
        cacheDir.listFiles()?.filter {
            it.name.endsWith(".play") || it.name.endsWith(".part")
        }?.forEach { it.delete() }
    }

    private fun savePassword(password: String) {
        val verifierSalt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val hash = deriveBytes(password, verifierSalt)
        val encryptionSalt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        prefs.edit()
            .putString("salt", Base64.encodeToString(verifierSalt, Base64.NO_WRAP))
            .putString("password_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
            .putString("encryption_salt", Base64.encodeToString(encryptionSalt, Base64.NO_WRAP))
            .apply()
    }

    private fun hasPassword(): Boolean =
        prefs.contains("salt") && prefs.contains("password_hash")

    private fun verifyPassword(password: String): Boolean {
        return try {
            val salt = Base64.decode(prefs.getString("salt", "") ?: return false, Base64.NO_WRAP)
            val expected = Base64.decode(prefs.getString("password_hash", "") ?: return false, Base64.NO_WRAP)
            MessageDigest.isEqual(expected, deriveBytes(password, salt))
        } catch (_: Exception) {
            false
        }
    }

    private fun initializeEncryptionKey(password: String) {
        var saltText = prefs.getString("encryption_salt", null)
        if (saltText.isNullOrBlank()) {
            val newSalt = ByteArray(16).also { SecureRandom().nextBytes(it) }
            saltText = Base64.encodeToString(newSalt, Base64.NO_WRAP)
            prefs.edit().putString("encryption_salt", saltText).commit()
        }
        val salt = Base64.decode(saltText, Base64.NO_WRAP)
        val raw = deriveBytes(password, salt)
        vaultKey = SecretKeySpec(raw, "AES")
        raw.fill(0)
    }

    private fun deriveBytes(password: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(password.toCharArray(), salt, 210000, 256)
        return try {
            SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec).encoded
        } finally {
            spec.clearPassword()
        }
    }

    private fun clearKey() {
        vaultKey = null
        playbackFile?.delete()
        playbackFile = null
    }

    private fun toast(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    companion object {
        private const val REQUEST_PICK = 4107
        private const val PICK_NONE = 0
        private const val PICK_COVER = 1
        private const val PICK_ADD_VIDEO = 2
        private const val PICK_REPLACE_VIDEO = 3
    }
}
