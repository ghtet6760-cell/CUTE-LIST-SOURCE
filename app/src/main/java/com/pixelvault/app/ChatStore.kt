package com.pixelvault.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

data class ChatMessage(
    val id: String,
    val body: String,
    val time: Long
)

class ChatStore(context: Context) {
    private val prefs = context.getSharedPreferences("pixel_vault_chat", Context.MODE_PRIVATE)

    @Synchronized
    fun list(): List<ChatMessage> {
        val array = try {
            JSONArray(prefs.getString("messages", "[]"))
        } catch (_: Exception) {
            JSONArray()
        }
        return (0 until array.length()).mapNotNull { i ->
            val item = array.optJSONObject(i) ?: return@mapNotNull null
            ChatMessage(
                item.optString("id"),
                item.optString("body"),
                item.optLong("time")
            )
        }
    }

    @Synchronized
    fun send(body: String) {
        val clean = body.trim()
        if (clean.isEmpty()) return
        val messages = list().toMutableList()
        messages.add(ChatMessage(UUID.randomUUID().toString(), clean, System.currentTimeMillis()))
        val array = JSONArray()
        messages.takeLast(1000).forEach {
            array.put(
                JSONObject()
                    .put("id", it.id)
                    .put("body", it.body)
                    .put("time", it.time)
            )
        }
        prefs.edit().putString("messages", array.toString()).apply()
    }

    @Synchronized
    fun delete(id: String) {
        val array = JSONArray()
        list().filterNot { it.id == id }.forEach {
            array.put(
                JSONObject()
                    .put("id", it.id)
                    .put("body", it.body)
                    .put("time", it.time)
            )
        }
        prefs.edit().putString("messages", array.toString()).apply()
    }
}
