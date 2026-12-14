package com.pixelvault.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.UUID
import javax.crypto.SecretKey

data class VaultVideo(
    val id: String,
    val displayName: String,
    val fileName: String
)

data class VaultCover(
    val id: String,
    val title: String,
    val imageName: String,
    val videos: List<VaultVideo>
)

class VaultStore(context: Context) {
    private val root = File(context.filesDir, "pixel_vault_data")
    private val coversDir = File(root, "covers")
    private val videosDir = File(root, "videos")
    private val metadataFile = File(root, "vault.json")

    init {
        coversDir.mkdirs()
        videosDir.mkdirs()
        if (!metadataFile.exists()) save(emptyList())
    }

    @Synchronized
    fun listCovers(): List<VaultCover> = load()

    @Synchronized
    fun addCover(input: InputStream, title: String): VaultCover {
        val covers = load().toMutableList()
        val id = UUID.randomUUID().toString()
        val imageName = "$id.jpg"
        val target = File(coversDir, imageName)
        val temp = File(coversDir, "$imageName.part")
        try {
            input.use { source ->
                temp.outputStream().use { output -> source.copyTo(output) }
            }
            if (!temp.renameTo(target)) throw IllegalStateException("Could not save cover image")
        } catch (e: Exception) {
            temp.delete()
            throw e
        }
        val cover = VaultCover(id, title.ifBlank { "Private Cover" }, imageName, emptyList())
        covers.add(cover)
        save(covers)
        return cover
    }

    @Synchronized
    fun addVideo(coverId: String, input: InputStream, displayName: String, key: SecretKey): VaultVideo {
        val covers = load().toMutableList()
        val index = covers.indexOfFirst { it.id == coverId }
        if (index < 0) throw IllegalArgumentException("Cover not found")
        val cover = covers[index]
        if (cover.videos.size >= MAX_VIDEOS_PER_COVER) {
            throw IllegalStateException("A cover can contain up to 30 videos")
        }
        val id = UUID.randomUUID().toString()
        val fileName = "$id.pvlt"
        VaultCrypto.encrypt(input, File(videosDir, fileName), key)
        val video = VaultVideo(id, displayName.ifBlank { "Private Video" }, fileName)
        covers[index] = cover.copy(videos = cover.videos + video)
        try {
            save(covers)
        } catch (e: Exception) {
            File(videosDir, fileName).delete()
            throw e
        }
        return video
    }

    @Synchronized
    fun replaceVideo(coverId: String, videoId: String, input: InputStream, displayName: String, key: SecretKey): VaultVideo {
        val covers = load().toMutableList()
        val index = covers.indexOfFirst { it.id == coverId }
        if (index < 0) throw IllegalArgumentException("Cover not found")
        val cover = covers[index]
        val videoIndex = cover.videos.indexOfFirst { it.id == videoId }
        if (videoIndex < 0) throw IllegalArgumentException("Video not found")
        val old = cover.videos[videoIndex]
        val newId = UUID.randomUUID().toString()
        val newName = "$newId.pvlt"
        VaultCrypto.encrypt(input, File(videosDir, newName), key)
        val replacement = VaultVideo(newId, displayName.ifBlank { old.displayName }, newName)
        val updatedVideos = cover.videos.toMutableList().also { it[videoIndex] = replacement }
        covers[index] = cover.copy(videos = updatedVideos)
        try {
            save(covers)
        } catch (e: Exception) {
            File(videosDir, newName).delete()
            throw e
        }
        File(videosDir, old.fileName).delete()
        return replacement
    }

    @Synchronized
    fun deleteVideo(coverId: String, videoId: String) {
        val covers = load().toMutableList()
        val index = covers.indexOfFirst { it.id == coverId }
        if (index < 0) return
        val cover = covers[index]
        val video = cover.videos.firstOrNull { it.id == videoId } ?: return
        covers[index] = cover.copy(videos = cover.videos.filterNot { it.id == videoId })
        save(covers)
        File(videosDir, video.fileName).delete()
    }

    @Synchronized
    fun deleteCover(coverId: String) {
        val covers = load().toMutableList()
        val cover = covers.firstOrNull { it.id == coverId } ?: return
        save(covers.filterNot { it.id == coverId })
        File(coversDir, cover.imageName).delete()
        cover.videos.forEach { File(videosDir, it.fileName).delete() }
    }

    fun encryptedVideoFile(video: VaultVideo): File = File(videosDir, video.fileName)

    fun createPlaybackFile(video: VaultVideo, key: SecretKey, cacheDir: File): File {
        val safeName = video.id + ".play"
        val output = File(cacheDir, safeName)
        VaultCrypto.decrypt(encryptedVideoFile(video), output, key)
        return output
    }

    @Synchronized
    private fun load(): List<VaultCover> {
        if (!metadataFile.exists()) return emptyList()
        val rootObject = JSONObject(metadataFile.readText())
        val array = rootObject.optJSONArray("covers") ?: JSONArray()
        val result = ArrayList<VaultCover>()
        for (i in 0 until array.length()) {
            val item = array.optJSONObject(i) ?: continue
            val videosJson = item.optJSONArray("videos") ?: JSONArray()
            val videos = ArrayList<VaultVideo>()
            for (j in 0 until videosJson.length()) {
                val v = videosJson.optJSONObject(j) ?: continue
                videos.add(
                    VaultVideo(
                        v.optString("id"),
                        v.optString("displayName"),
                        v.optString("fileName")
                    )
                )
            }
            result.add(
                VaultCover(
                    item.optString("id"),
                    item.optString("title"),
                    item.optString("imageName"),
                    videos
                )
            )
        }
        return result
    }

    @Synchronized
    private fun save(covers: List<VaultCover>) {
        val array = JSONArray()
        covers.forEach { cover ->
            val videos = JSONArray()
            cover.videos.forEach { video ->
                videos.put(
                    JSONObject()
                        .put("id", video.id)
                        .put("displayName", video.displayName)
                        .put("fileName", video.fileName)
                )
            }
            array.put(
                JSONObject()
                    .put("id", cover.id)
                    .put("title", cover.title)
                    .put("imageName", cover.imageName)
                    .put("videos", videos)
            )
        }
        val temp = File(root, "vault.json.part")
        try {
            FileOutputStream(temp).use { output ->
                output.write(JSONObject().put("covers", array).toString().toByteArray(Charsets.UTF_8))
                output.fd.sync()
            }
            try {
                Files.move(
                    temp.toPath(),
                    metadataFile.toPath(),
                    StandardCopyOption.ATOMIC_MOVE,
                    StandardCopyOption.REPLACE_EXISTING
                )
            } catch (_: AtomicMoveNotSupportedException) {
                Files.move(temp.toPath(), metadataFile.toPath(), StandardCopyOption.REPLACE_EXISTING)
            }
        } catch (e: Exception) {
            temp.delete()
            throw IllegalStateException("Could not safely update vault index", e)
        }
    }

    companion object {
        const val MAX_VIDEOS_PER_COVER = 30
    }
}
