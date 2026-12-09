<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Trek itineraries change from "one line per day" ({"en": ["Day 1: Arrive Kathmandu", …], "te": […]})
 * to rows with a title and details, each translated on its own:
 *   [{"title": {"en": "Day 1", "te": …}, "details": {"en": "Arrive Kathmandu", "te": …}}, …]
 * A line is split at its first colon ("Day 1: Arrive Kathmandu" → "Day 1" + "Arrive Kathmandu").
 * Translations are kept row by row when the translated list has the same number of lines.
 */
return new class extends Migration
{
    private function split(string $line): array
    {
        $line = trim($line);
        if (preg_match('/^([^:：]{1,40})[:：]\s*(.+)$/u', $line, $m)) {
            return [trim($m[1]), trim($m[2])];
        }

        return [$line, ''];
    }

    public function up(): void
    {
        foreach (DB::table('treks')->select('id', 'itinerary')->get() as $trek) {
            $value = json_decode((string) $trek->itinerary, true);
            if (! is_array($value) || $value === [] || array_is_list($value)) {
                continue; // empty, or already in the new format
            }
            $en = array_values(array_filter((array) ($value['en'] ?? []), fn ($l) => trim((string) $l) !== ''));
            $rows = [];
            foreach ($en as $i => $line) {
                [$title, $details] = $this->split((string) $line);
                $row = ['title' => ['en' => $title]];
                if ($details !== '') {
                    $row['details'] = ['en' => $details];
                }
                foreach ($value as $code => $lines) {
                    if ($code === 'en' || ! is_array($lines)) {
                        continue;
                    }
                    $lines = array_values(array_filter($lines, fn ($l) => trim((string) $l) !== ''));
                    if (count($lines) !== count($en)) {
                        continue; // cannot match rows; re-translated when English is next saved
                    }
                    [$t, $d] = $this->split((string) $lines[$i]);
                    if ($details === '') {
                        $t = trim((string) $lines[$i]);
                        $d = '';
                    }
                    $row['title'][$code] = $t;
                    if ($d !== '' && isset($row['details'])) {
                        $row['details'][$code] = $d;
                    }
                }
                $rows[] = $row;
            }
            DB::table('treks')->where('id', $trek->id)->update(['itinerary' => $rows ? json_encode($rows, JSON_UNESCAPED_UNICODE) : null]);
        }
    }

    public function down(): void
    {
        foreach (DB::table('treks')->select('id', 'itinerary')->get() as $trek) {
            $rows = json_decode((string) $trek->itinerary, true);
            if (! is_array($rows) || ! array_is_list($rows) || $rows === []) {
                continue;
            }
            $out = [];
            foreach ($rows as $row) {
                foreach ((array) ($row['title'] ?? []) as $code => $title) {
                    $details = $row['details'][$code] ?? '';
                    $out[$code][] = trim($title.($details !== '' ? ': '.$details : ''));
                }
            }
            DB::table('treks')->where('id', $trek->id)->update(['itinerary' => json_encode($out, JSON_UNESCAPED_UNICODE)]);
        }
    }
};
