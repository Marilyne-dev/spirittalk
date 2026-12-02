<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatMessage extends Model {
    protected $fillable = ['user_id', 'role', 'text', 'scripture_quote'];

    protected $casts = [
        'scripture_quote' => 'array',
    ];

    public function user() {
        return $this->belongsTo(User::class);
    }
}
