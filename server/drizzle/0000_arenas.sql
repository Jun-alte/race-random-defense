CREATE TABLE arenas (
  id TEXT PRIMARY KEY, cap INTEGER NOT NULL, listed INTEGER NOT NULL,
  edition INTEGER NOT NULL, seed INTEGER NOT NULL, created INTEGER NOT NULL, start INTEGER
);
--> statement-breakpoint
CREATE TABLE seats (
  n INTEGER PRIMARY KEY AUTOINCREMENT, arena TEXT NOT NULL REFERENCES arenas(id) ON DELETE CASCADE,
  ticket TEXT NOT NULL UNIQUE, race TEXT NOT NULL, seen INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX seats_in_room ON seats(arena);
--> statement-breakpoint
CREATE TABLE moves (
  id INTEGER PRIMARY KEY AUTOINCREMENT, arena TEXT NOT NULL REFERENCES arenas(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL, seq INTEGER NOT NULL, tick INTEGER NOT NULL,
  action TEXT NOT NULL, a INTEGER NOT NULL, b INTEGER NOT NULL, UNIQUE(arena, seat, seq)
);
--> statement-breakpoint
CREATE INDEX moves_in_room ON moves(arena, id);
