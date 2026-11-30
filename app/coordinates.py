"""Paper board: 1 left of north, increasing counterclockwise to 24."""


def advance_column(column, direction, steps=1):
    # Direction +1 always means physical clockwise, hence decreasing labels.
    return (column - 1 - direction * steps) % 24 + 1
