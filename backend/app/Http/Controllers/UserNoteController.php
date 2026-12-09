<?php

namespace App\Http\Controllers;

use App\Models\UserNote;
use App\Services\XpService;
use Illuminate\Http\Request;

class UserNoteController extends Controller {
    public function index(Request $request) {
        return response()->json($request->user()->notes()->orderBy('created_at', 'desc')->get());
    }

    public function store(Request $request) {
        $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'category' => 'nullable|string',
            'source' => 'nullable|string',
            'reference' => 'nullable|string',
        ]);

        $note = $request->user()->notes()->create($request->all());

        // Récompense XP via XpService (plafonds journaliers) : écrire des
        // notes stimule la sagesse — dans la limite de 3 notes par jour.
        $xpGained = XpService::award($request->user(), 'note', 25);

        $payload = $note->toArray();
        $payload['xp_gained'] = $xpGained;
        $payload['total_xp'] = $request->user()->refresh()->xp_points;

        return response()->json($payload, 201);
    }

    public function destroy(Request $request, $id) {
        $note = $request->user()->notes()->findOrFail($id);
        $note->delete();
        return response()->json(['message' => 'Note personnelle supprimée']);
    }
}