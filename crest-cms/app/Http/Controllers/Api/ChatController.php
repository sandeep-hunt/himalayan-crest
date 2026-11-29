<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatConversation;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Website chat assistant -> CMS. The chat first asks the visitor's name, mobile number and
 * (optional) email, then starts a conversation here and sends every message to be stored.
 */
class ChatController extends Controller
{
    /** Messages sent with navigator/keepalive arrive as text/plain JSON. */
    private function input(Request $request): void
    {
        if (! $request->isJson() && str_starts_with(trim((string) $request->getContent()), '{')) {
            $request->merge((array) json_decode($request->getContent(), true));
        }
    }

    public function start(Request $request)
    {
        $this->input($request);
        $data = $request->validate([
            'name' => 'required|string|min:2|max:80',
            'phone' => ['required', 'string', 'max:30', 'regex:/^\+?[0-9][0-9\s\-()]{5,24}$/'],
            'email' => 'nullable|email|max:150',
            'locale' => 'nullable|string|max:10',
            'page' => 'nullable|string|max:500',
        ]);
        $chat = ChatConversation::create([
            'token' => (string) Str::uuid(),
            'name' => trim(strip_tags($data['name'])),
            'phone' => trim($data['phone']),
            'email' => $data['email'] ?? null,
            'locale' => preg_replace('/[^a-z-]/', '', strtolower($data['locale'] ?? 'en')) ?: 'en',
            'page_url' => $data['page'] ?? null,
            'ip' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 290, ''),
            'last_message_at' => now(),
        ]);

        return response()->json(['token' => $chat->token], 201);
    }

    public function messages(Request $request, string $token)
    {
        $this->input($request);
        $chat = ChatConversation::where('token', $token)->first();
        if (! $chat) {
            return response()->json(['message' => 'Conversation not found.'], 404);
        }
        $data = $request->validate([
            'messages' => 'required|array|min:1|max:50',
            'messages.*.from' => 'required|in:visitor,bot',
            'messages.*.text' => 'required|string|max:5000',
            'messages.*.at' => 'nullable|date',
        ]);
        $now = now();
        $rows = [];
        foreach ($data['messages'] as $m) {
            $at = isset($m['at']) ? Carbon::parse($m['at']) : $now;
            if ($at->isFuture() || $at->lt($now->copy()->subDay())) {
                $at = $now;
            }
            $rows[] = ['chat_conversation_id' => $chat->id, 'sender' => $m['from'], 'text' => trim($m['text']), 'sent_at' => $at, 'created_at' => $now];
        }
        $chat->messages()->insert($rows);
        $chat->forceFill([
            'message_count' => $chat->message_count + count($rows),
            'last_message_at' => $now,
            'is_read' => false, // new messages -> unread again in the admin
        ])->save();

        return response()->json(['ok' => true]);
    }
}
