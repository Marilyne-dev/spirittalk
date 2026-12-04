<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model {
    protected $fillable = [
        'user_id', 'item_key', 'amount', 'currency', 'status',
        'fedapay_transaction_id', 'paid_at',
    ];

    protected $casts = [
        'amount' => 'integer',
        'paid_at' => 'datetime',
    ];

    public function user() {
        return $this->belongsTo(User::class);
    }

    public function isApproved(): bool {
        return $this->status === 'approved';
    }
}
