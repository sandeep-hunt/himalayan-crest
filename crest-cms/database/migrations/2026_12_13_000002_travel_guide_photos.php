<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Client feedback, 3rd edition: "Before You Trek" cards get a photo.
 * A matching photo from the website's own library is set on each guide that has none yet
 * (the photo can be changed in Admin -> Travel Guides).
 */
return new class extends Migration
{
    public const PHOTOS = [
        'nepal-visa' => 'prayer-flags.jpg',
        'best-time-to-trek' => 'gokyo-valley.jpg',
        'packing-list' => 'ebc-trekkers.jpg',
        'altitude' => 'mera-sunrise.jpg',
        'travel-insurance' => 'langtang.jpg',
        'trekking-permits' => 'mustang.jpg',
        'getting-to-nepal' => 'poon-hill.jpg',
        'money-and-sim' => 'namche.jpg',
    ];

    public function up(): void
    {
        foreach (self::PHOTOS as $slug => $file) {
            DB::table('guides')->where('slug', $slug)->where(fn ($q) => $q->whereNull('image')->orWhere('image', ''))
                ->update(['image' => 'uploads/seed/'.$file]);
        }
    }

    public function down(): void
    {
        foreach (self::PHOTOS as $slug => $file) {
            DB::table('guides')->where('slug', $slug)->where('image', 'uploads/seed/'.$file)->update(['image' => null]);
        }
    }
};
