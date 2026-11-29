<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ChatConversation;
use Illuminate\Http\Request;

/** Admin -> Chat Conversations: every website chat with the visitor's details and all messages. */
class ChatConversationController extends Controller
{
    public function index(Request $request)
    {
        $query = ChatConversation::query();
        if ($q = trim((string) $request->query('q'))) {
            $like = '%'.str_replace(['%', '_'], ['\%', '\_'], mb_strtolower($q)).'%';
            $digits = preg_replace('/\D/', '', $q);
            $query->where(function ($w) use ($like, $digits) {
                $w->whereRaw('LOWER(name) LIKE ?', [$like])->orWhereRaw('LOWER(email) LIKE ?', [$like])->orWhereRaw('LOWER(phone) LIKE ?', [$like]);
                if (strlen($digits) >= 3) {
                    // match a number typed with or without spaces / +
                    $w->orWhereRaw("REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '+', ''), '-', ''), '(', '') LIKE ?", ['%'.$digits.'%']);
                }
            });
        }
        if ($request->query('status') === 'unread') {
            $query->where('is_read', false);
        }
        $chats = $query->orderByDesc('last_message_at')->orderByDesc('id')->paginate(25)->withQueryString();
        $unread = ChatConversation::where('is_read', false)->count();

        return view('admin.chats.index', compact('chats', 'unread'));
    }

    public function show(ChatConversation $chat)
    {
        if (! $chat->is_read) {
            $chat->forceFill(['is_read' => true])->save();
        }
        $chat->load('messages');

        return view('admin.chats.show', compact('chat'));
    }

    public function destroy(ChatConversation $chat)
    {
        $name = $chat->name;
        $chat->delete();

        return redirect()->route('admin.chats.index')->with('success', "The conversation with {$name} was deleted.");
    }
}
