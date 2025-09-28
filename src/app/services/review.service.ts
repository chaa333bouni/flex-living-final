import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, BehaviorSubject, tap } from 'rxjs';

// --- Les interfaces ne changent pas ---
export interface Review {
  id: number;
  listingName: string;
  guestName: string;
  channel: string;
  publicReview: string;
  submittedAt: string;
  overallRating: number;
  categories: any;
  isApproved: boolean;
  [key: string]: any;
}
export interface ShowcaseProperty { listingName: string; imageUrl: string; }
export interface GoogleApiResponse { result: { reviews: GoogleReview[]; }; status: string; }
export interface GoogleReview { author_name: string; profile_photo_url: string; rating: number; text: string; relative_time_description: string; }

@Injectable({
  providedIn: 'root'
} )
export class ReviewService {
  // Un "sujet" qui va contenir notre liste d'avis et son état (approuvé/non)
  private reviewsSubject = new BehaviorSubject<Review[]>([]);
  reviews$ = this.reviewsSubject.asObservable();

  private hasLoaded = false;

  constructor(private http: HttpClient ) { }

  // Charge les données depuis le JSON une seule fois
  private loadInitialData(): Observable<Review[]> {
    if (this.hasLoaded) {
      return of(this.reviewsSubject.getValue());
    }
    return this.http.get<{ result: any[] }>('assets/mockReviews.json' ).pipe(
      map(data => {
        // On fait la normalisation que le backend faisait
        const normalizedReviews = data.result.map(review => {
          const totalRating = review.reviewCategory.reduce((sum: any, cat: any) => sum + cat.rating, 0);
          const averageRating = totalRating / review.reviewCategory.length;
          return {
            ...review,
            submittedAt: new Date(review.submittedAt).toISOString(),
            overallRating: parseFloat(averageRating.toFixed(2)),
            isApproved: false // Tout commence comme non approuvé
          };
        });
        this.reviewsSubject.next(normalizedReviews);
        this.hasLoaded = true;
        return normalizedReviews;
      })
    );
  }

  getReviews(): Observable<Review[]> {
    return this.loadInitialData().pipe(
      // On retourne toujours la dernière version de notre liste
      map(() => this.reviewsSubject.getValue())
    );
  }

  // La mise à jour se fait maintenant en mémoire
  updateApprovalStatus(id: number, isApproved: boolean): Observable<Review> {
    const currentReviews = this.reviewsSubject.getValue();
    const reviewToUpdate = currentReviews.find(r => r.id === id);

    if (reviewToUpdate) {
      reviewToUpdate.isApproved = isApproved;
      this.reviewsSubject.next([...currentReviews]); // On notifie les abonnés du changement
      return of({ ...reviewToUpdate });
    }
    return of(); // ou throw une erreur
  }

  getPublicReviewsForListing(listingName: string): Observable<Review[]> {
    return this.reviews$.pipe(
      map(reviews => reviews.filter(r => r.isApproved && r.listingName === listingName))
    );
  }

  getShowcaseProperties(): Observable<ShowcaseProperty[]> {
    return this.reviews$.pipe(
      map(reviews => {
        const approvedReviews = reviews.filter(r => r.isApproved);
        const uniqueListingNames = [...new Set(approvedReviews.map(r => r.listingName))];
        return uniqueListingNames.map(name => {
          let imageUrl = 'assets/house1.jpg';
          if (name.includes('Shoreditch Heights')) imageUrl = 'assets/house1.jpg';
          else if (name.includes('Maple Street')) imageUrl = 'assets/house2.jpg';
          else if (name.includes('Oak Avenue')) imageUrl = 'assets/house3.jpg';
          return { listingName: name, imageUrl: imageUrl };
        });
      })
    );
  }

  getGoogleReviews(listingName: string): Observable<GoogleReview[]> {
    return this.http.get<{ [key: string]: GoogleApiResponse }>('assets/mockGoogleApiResponse.json' ).pipe(
      map(mockData => {
        const apiResponse = mockData[listingName] || mockData['default'];
        if (apiResponse && apiResponse.status === 'OK' && apiResponse.result && apiResponse.result.reviews) {
          return apiResponse.result.reviews;
        }
        return [];
      })
    );
  }
}
