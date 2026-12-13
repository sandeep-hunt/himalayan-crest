<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Client feedback, 3rd edition:
 * - treks: "Group size" (1-15) and "Accommodation" (Teahouses/ Hotel) in the trek details
 * - "Island Peak (Imja Tse)" name; "Lobuche East" in the Peak Climbing menu
 * - Tours menu: "Cultural treks" removed, "Adventure on Wheels" (2 wheels / 4 wheels) added
 * - homepage: company intro "More Than Reaching a Destination"; "Start here" replaced by the logo;
 *   Traveler Stories no longer has a background photo
 * Rows are matched by their English text, so the migration also works on a copy of the live database.
 */
return new class extends Migration
{
    private function en(string $text): string
    {
        return json_encode(['en' => $text], JSON_UNESCAPED_UNICODE);
    }

    private function menuItem(string $title, ?int $parentId = null): ?object
    {
        return DB::table('menu_items')
            ->where('location', 'header')
            ->when($parentId === null, fn ($q) => $q->whereNull('parent_id'), fn ($q) => $q->where('parent_id', $parentId))
            ->get()
            ->first(fn ($m) => (json_decode((string) $m->title, true)['en'] ?? null) === $title);
    }

    public function up(): void
    {
        // ---- treks: group size + accommodation
        Schema::table('treks', function (Blueprint $t) {
            if (! Schema::hasColumn('treks', 'group_size')) {
                $t->json('group_size')->nullable();
            }
            if (! Schema::hasColumn('treks', 'accommodation')) {
                $t->json('accommodation')->nullable();
            }
        });
        DB::table('treks')->whereNull('group_size')->update(['group_size' => $this->en('1-15')]);
        DB::table('treks')->whereNull('accommodation')->update(['accommodation' => $this->en('Teahouses/ Hotel')]);

        // ---- Island Peak (Imja Tse)
        foreach (DB::table('treks')->where('slug', 'island')->get() as $trek) {
            $name = json_decode((string) $trek->name, true) ?: [];
            if (($name['en'] ?? '') === 'Island Peak Climb') {
                $name['en'] = 'Island Peak (Imja Tse) Climb';
                DB::table('treks')->where('id', $trek->id)->update(['name' => json_encode($name, JSON_UNESCAPED_UNICODE)]);
            }
        }

        $now = now();
        $add = fn (int $parent, string $title, ?string $subtitle, ?string $column, string $action, ?string $target, int $order) => DB::table('menu_items')->insert([
            'parent_id' => $parent, 'location' => 'header', 'title' => $this->en($title),
            'subtitle' => $subtitle ? $this->en($subtitle) : null, 'column' => $column ? $this->en($column) : null,
            'action' => $action, 'target' => $target, 'is_button' => false, 'sort_order' => $order, 'is_published' => true,
            'created_at' => $now, 'updated_at' => $now,
        ]);

        // ---- Peak Climbing: Lobuche East (the treks Mera Peak and Island Peak are listed automatically)
        if ($peaks = $this->menuItem('Peak Climbing')) {
            if (! $this->menuItem('Lobuche East', $peaks->id)) {
                DB::table('menu_items')->where('parent_id', $peaks->id)->increment('sort_order');
                $add($peaks->id, 'Lobuche East', '6,119 m · Ask our team', null, 'plan', "I'm interested in climbing Lobuche East.", 1);
            }
        }

        // ---- Tours: remove "Cultural treks", add "Adventure on Wheels"
        if ($tours = $this->menuItem('Tours')) {
            if ($cultural = $this->menuItem('Cultural treks', $tours->id)) {
                DB::table('menu_items')->where('id', $cultural->id)->delete();
            }
            if (! $this->menuItem('Upper Mustang / Lo Manthang Motorcycle Expedition', $tours->id)) {
                DB::table('menu_items')->where('id', $tours->id)->update(['style' => 'mega']);
                DB::table('menu_items')->where('parent_id', $tours->id)->update(['column' => $this->en('Tours')]);
                $order = 10;
                $two = [
                    ['Mustang Region', 'Upper Mustang / Lo Manthang Motorcycle Expedition'],
                    ['Annapurna & Manang Region', 'Manang Valley and Tilicho Lake Ride'],
                    ['Karnali Region', 'Rara Lake Motorcycle Expedition'],
                    ['Central Nepal', 'Kathmandu, Bandipur, Pokhara and Chitwan Grand Ride'],
                ];
                $four = [
                    [null, 'Kathmandu Heritage Tour'],
                    ['Mustang Region', 'Upper Mustang / Lo Manthang Jeep Expedition'],
                    ['Annapurna & Manang Region', 'Manang Valley and Tilicho Lake Drive'],
                    ['Karnali Region', 'Rara Lake Jeep Expedition'],
                    ['Central Nepal', 'Kathmandu, Bandipur, Pokhara and Chitwan Grand Drive'],
                ];
                foreach ([['Adventure on 2 Wheels', $two, 'motorcycle'], ['Adventure on 4 Wheels', $four, 'jeep']] as [$column, $rows, $kind]) {
                    foreach ($rows as [$region, $title]) {
                        $add($tours->id, $title, $region, $column, 'plan', "I'm interested in the {$title} ({$kind} tour).", $order++);
                    }
                }
            }
        }

        // ---- homepage sections
        $section = fn (string $key) => DB::table('sections')->where('key', $key)->first();
        $save = function (string $key, array $content) use ($now) {
            DB::table('sections')->updateOrInsert(['key' => $key], ['content' => json_encode($content, JSON_UNESCAPED_UNICODE), 'updated_at' => $now]);
        };
        if (! $section('intro')) {
            DB::table('sections')->insert(['key' => 'intro', 'created_at' => $now, 'updated_at' => $now, 'content' => json_encode([
                'title' => ['en' => 'More Than Reaching a Destination.'],
                'text' => ['en' => "Created with a vision to bring the world closer to the Himalayas, through journeys built on trust, local expertise, and a genuine passion for exploration.\n\nBorn in Nepal, Crest Himalaya was founded to offer travelers a more meaningful way to discover the mountains — combining professional guidance, authentic local experiences, and responsible travel.\n\nWe aspire to become a name travelers trust when they think of exploring Nepal, making every journey as rewarding as the destination itself."],
            ], JSON_UNESCAPED_UNICODE)]);
        }
        foreach (['closing' => 'eyebrow', 'stories' => 'image'] as $key => $field) {
            if ($row = $section($key)) {
                $content = json_decode((string) $row->content, true) ?: [];
                unset($content[$field]);
                $save($key, $content);
            }
        }
    }

    public function down(): void
    {
        Schema::table('treks', function (Blueprint $t) {
            $t->dropColumn(['group_size', 'accommodation']);
        });
    }
};
