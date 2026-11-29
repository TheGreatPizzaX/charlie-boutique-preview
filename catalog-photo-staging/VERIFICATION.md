# Staging verification · 29 November 2026

Chrome rendered two catalog test cards at each viewport width. The centered test object occupies 80% of the long axis of a 1000 × 1000 image. Each corrected image box stayed within its frame, centered on both axes, with object-fit: contain. At 449 px the lower edge was visibly clipped before and visible after.

| Viewport (CSS px) | Frame height | Image height before | Image height after |
| ---: | ---: | ---: | ---: |
| 337 | 134 | 143 | 114 |
| 375 | 134 | 162 | 114 |
| 390 | 134 | 170 | 114 |
| 430 | 134 | 190 | 114 |
| 449 | 134 | 199 | 114 |
| 1440 | 296 | 268 | 268 |

The comparison uses synthetic artwork and desktop Chrome at the listed layout widths. The Staging overlay uses the existing local orders/store build and storefront-v0302 snapshot. No production entry point is changed.
