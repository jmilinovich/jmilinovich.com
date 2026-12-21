---
title: Maelstrom
date: "2026-12-18"
number: "008"
medium: pen on paper, 11 × 14 in
cover: ./cover.png
alt: A dense black maze tiled with whorls, each a set of rings stepping in toward an eye, with a thin red line winding from an arrow on the top edge to the eye of the largest whorl.
caption: the sheet I plotted · seed 64174
toggles:
  - id: solution
    label: solution
---

Maelstrom is a maze generator for my pen plotter. It makes a new maze every time it runs, with exactly one way through. The one above is the sheet I plotted. Press Generate and your browser will draw another.

The sheet is tiled with whorls. Each whorl is a convex region cut into rings that step in from its edge toward an eye, and one large whorl near the middle holds the goal at its eye. You can see the goal from anywhere on the sheet, though it's hard to get to.

Most of the difficulty comes from two sources: a 2007 paper on vortex mazes by Xu and Kaplan, and Walter Pullen's [notes on what makes a maze hard](https://www.astrolog.org/labyrnth/psych.htm). Passages wind around each other into every eye, so it's easy to lose track of which exit from a whorl leads where. Cells are irregular (there's no grid), and passage width and spiral direction change from one whorl to the next.

A depth-first search carves the maze outward from the goal. That makes it a spanning tree over every cell, with no loops and one path. This kind of search leaves few dead ends, and the ones it leaves are long, so a wrong turn can take you a long way before you find out. The entrance is the edge cell farthest from the goal. Once the maze is carved, a breadth-first search checks that the path is the only one, and the red line is drawn from the maze's own geometry: down the middle of each ring, square through each door, and into the eye.

The maze also has to come out clean on paper. Cuts between cells only run square across a ring, sharp corners get bevelled, and no door is narrower than 1.25 mm, so every gap still reads as an opening once it's in ink. Any maze that leaves a cell sealed off gets thrown away and redrawn.

The generator started in Python. What runs on this page is a JavaScript port that makes the same maze from the same seed, to the last bit. Every coordinate is computed with nothing but addition, subtraction, multiplication, division and square roots, which round identically in both languages, and a test checks a thousand seeds against the Python version. So a link with a seed in it brings back the same maze.

The plotter is a Bantam Tools NextDraw with 0.45 mm pens, black for the walls and red for the solution. The walls take about 23 minutes to plot and the red line about three. If you plot only the black layer, you get a maze someone can solve.

My sheet is seed 64174. It was drawn before the red line was rewritten for the browser, so the same seed makes a different maze today.
