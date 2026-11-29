<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One message in a chat conversation: from the visitor or the assistant (bot). */
class ChatMessage extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['sent_at' => 'datetime'];
    }
}
